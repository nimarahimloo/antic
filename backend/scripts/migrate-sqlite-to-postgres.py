#!/usr/bin/env python3
"""One-way, guarded transfer of an existing SQLite database into an empty PostgreSQL database.

The destination schema must already have been created with Prisma db push. This
script never deletes or changes the SQLite source. It creates a SQLite online
backup beside the source, then copies matching tables/columns in FK-safe order.
"""
from __future__ import annotations

import argparse
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def quote_ident(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def run_psql(database_url: str, sql: str) -> str:
    command = [
        "psql",
        "--no-psqlrc",
        "--no-align",
        "--tuples-only",
        "--field-separator=\t",
        "--set=ON_ERROR_STOP=1",
        "--dbname",
        database_url,
        "--command",
        sql,
    ]
    result = subprocess.run(command, check=False, text=True, capture_output=True)
    if result.returncode != 0:
        # Do not echo the command or DATABASE_URL, which can contain credentials.
        raise RuntimeError(result.stderr.strip() or "PostgreSQL query failed")
    return result.stdout.strip()


def csv_value(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, memoryview):
        value = value.tobytes()
    if isinstance(value, bytes):
        return "\\x" + value.hex()
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def write_copy_csv(path: Path, rows: list[sqlite3.Row], columns: list[str]) -> int:
    # CSV NULL is an unquoted \\N; every non-null value is quoted so a literal
    # string equal to \\N remains data rather than becoming SQL NULL.
    with path.open("w", encoding="utf-8", newline="") as output:
        count = 0
        for row in rows:
            cells: list[str] = []
            for column in columns:
                value = csv_value(row[column])
                if value is None:
                    cells.append(r"\N")
                else:
                    cells.append('"' + value.replace('"', '""') + '"')
            output.write(",".join(cells) + "\n")
            count += 1
    return count


def topological_order(tables: set[str], dependencies: dict[str, set[str]]) -> list[str]:
    remaining = set(tables)
    ordered: list[str] = []
    while remaining:
        ready = sorted(table for table in remaining if not (dependencies.get(table, set()) & remaining))
        if not ready:
            cycle = ", ".join(sorted(remaining))
            raise RuntimeError(f"Foreign-key cycle prevents a safe import order: {cycle}")
        ordered.extend(ready)
        remaining.difference_update(ready)
    return ordered


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", default=os.environ.get("SQLITE_SOURCE_PATH"),
                        help="Path to the authoritative SQLite database (or SQLITE_SOURCE_PATH)")
    args = parser.parse_args()

    if not args.source:
        parser.error("--source or SQLITE_SOURCE_PATH is required")
    source_path = Path(args.source).expanduser().resolve()
    if not source_path.is_file():
        parser.error(f"SQLite source file does not exist: {source_path}")

    database_url = os.environ.get("DATABASE_URL", "")
    if not database_url.startswith(("postgresql://", "postgres://")):
        parser.error("DATABASE_URL must point to the PostgreSQL destination")
    if not shutil.which("psql"):
        parser.error("psql is required; install postgresql-client before running this script")

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = source_path.with_name(f"{source_path.name}.before-postgresql-{stamp}.bak")
    if backup_path.exists():
        raise RuntimeError(f"Refusing to overwrite existing backup: {backup_path}")

    with sqlite3.connect(source_path) as source:
        with sqlite3.connect(backup_path) as backup:
            source.backup(backup)
        source.row_factory = sqlite3.Row

        source_tables = {
            row["name"]
            for row in source.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            )
            if row["name"] != "_prisma_migrations"
        }

        target_rows = run_psql(
            database_url,
            """
            SELECT table_name, column_name, data_type, is_nullable,
                   column_default, is_identity, is_generated
            FROM information_schema.columns
            WHERE table_schema = 'public'
            ORDER BY table_name, ordinal_position
            """,
        )
        target_columns: dict[str, list[tuple[str, str, str, str, str, str]]] = {}
        for line in target_rows.splitlines() if target_rows else []:
            table, column, data_type, nullable, default, identity, generated = line.split("\t", 6)
            target_columns.setdefault(table, []).append(
                (column, data_type, nullable, default, identity, generated)
            )

        target_tables = set(target_columns) - {"_prisma_migrations"}
        copy_tables = source_tables & target_tables
        if not copy_tables:
            raise RuntimeError("No common application tables found; verify the source and PostgreSQL schema")

        # Never silently drop rows from legacy tables that no longer exist in Prisma.
        source_only = sorted(source_tables - target_tables)
        for table in source_only:
            count = source.execute(f"SELECT COUNT(*) FROM {quote_ident(table)}").fetchone()[0]
            if count:
                raise RuntimeError(
                    f"Source table {table} has {count} rows but no PostgreSQL target. "
                    "Add an explicit mapping or archive plan before retrying."
                )

        # The complete target schema must be empty. Never merge into an existing or partial DB.
        for table in sorted(target_tables):
            has_rows = run_psql(
                database_url,
                f"SELECT CASE WHEN EXISTS (SELECT 1 FROM {quote_ident(table)} LIMIT 1) "
                "THEN 'yes' ELSE 'no' END",
            )
            if has_rows == "yes":
                raise RuntimeError(
                    f"Destination table {table} is not empty. "
                    "Use a new empty PostgreSQL database; this importer never merges data."
                )

        fk_rows = run_psql(
            database_url,
            """
            SELECT tc.table_name, ccu.table_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_catalog = kcu.constraint_catalog
             AND tc.constraint_schema = kcu.constraint_schema
             AND tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage ccu
              ON ccu.constraint_catalog = tc.constraint_catalog
             AND ccu.constraint_schema = tc.constraint_schema
             AND ccu.constraint_name = tc.constraint_name
            WHERE tc.constraint_type = 'FOREIGN KEY'
              AND tc.table_schema = 'public'
            """,
        )
        dependencies: dict[str, set[str]] = {}
        for line in fk_rows.splitlines() if fk_rows else []:
            child, parent = line.split("\t", 1)
            if child in copy_tables and parent in copy_tables and child != parent:
                dependencies.setdefault(child, set()).add(parent)

        ordered_tables = topological_order(copy_tables, dependencies)
        imported_counts: dict[str, int] = {}

        with tempfile.TemporaryDirectory(prefix="antic-postgres-import-") as temp_dir:
            temp_path = Path(temp_dir)
            psql_script = temp_path / "import.sql"
            commands = ["BEGIN;"]

            for index, table in enumerate(ordered_tables):
                source_columns = [
                    row[1]
                    for row in source.execute(f"PRAGMA table_info({quote_ident(table)})")
                ]
                destination_metadata = target_columns[table]
                destination_columns = [column for column, *_ in destination_metadata]
                columns = [column for column in source_columns if column in destination_columns]
                if not columns:
                    continue

                missing_required = [
                    column for column, _data_type, nullable, default, identity, generated
                    in destination_metadata
                    if column not in columns
                    and nullable == "NO"
                    and not default
                    and identity == "NO"
                    and generated == "NEVER"
                ]
                if missing_required:
                    raise RuntimeError(
                        f"Cannot import {table}: required target columns have no source value/default: "
                        + ", ".join(missing_required)
                    )

                rows = source.execute(
                    f"SELECT {', '.join(quote_ident(column) for column in columns)} "
                    f"FROM {quote_ident(table)}"
                ).fetchall()
                csv_path = temp_path / f"table-{index:04d}.csv"
                count = write_copy_csv(csv_path, rows, columns)
                imported_counts[table] = count

                quoted_columns = ", ".join(quote_ident(column) for column in columns)
                # Temporary directory is generated under /tmp and contains no quote characters.
                commands.append(
                    f"\\copy {quote_ident(table)} ({quoted_columns}) "
                    f"FROM '{csv_path}' WITH (FORMAT csv, NULL '\\N')"
                )

            commands.append("COMMIT;")
            psql_script.write_text("\n".join(commands) + "\n", encoding="utf-8")

            result = subprocess.run(
                [
                    "psql",
                    "--no-psqlrc",
                    "--set=ON_ERROR_STOP=1",
                    "--dbname",
                    database_url,
                    "--file",
                    str(psql_script),
                ],
                check=False,
                text=True,
                capture_output=True,
            )
            if result.returncode != 0:
                raise RuntimeError(result.stderr.strip() or "PostgreSQL import failed; transaction was rolled back")

        print("SQLite source retained; a verified backup was created.")
        print(f"SQLite backup: {backup_path}")
        print("Imported rows:")
        for table, count in sorted(imported_counts.items()):
            actual = int(run_psql(database_url, f"SELECT COUNT(*) FROM {quote_ident(table)}"))
            if actual != count:
                raise RuntimeError(f"Row count mismatch for {table}: expected {count}, found {actual}")
            print(f"  {table}: {actual}")

        print("Migration data copy completed. Keep the SQLite source and backup until application verification.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
