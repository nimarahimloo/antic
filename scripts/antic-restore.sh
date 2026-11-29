#!/usr/bin/env bash
set -euo pipefail

cat >&2 <<'EOF'
ERROR: antic-restore.sh is deprecated.

This script restored the legacy SQLite dev.db format and must not be used by the
PostgreSQL deployment. No files, environment variables, or databases were changed.

For a complete backup containing db/postgres.dump:
  ./scripts/full-restore.sh /path/to/antic-full-backup.zip

For a PostgreSQL database dump only:
  ./scripts/restore-postgres.sh /absolute/path/to/postgres.dump --confirm
EOF
exit 2
