"use client";

import type { ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ColumnConfig {
  key: string;
  label: string;
  render?: (value: unknown, record: Record<string, unknown>) => ReactNode;
}

interface AdminEntityRecordListProps {
  title: string;
  columns: ColumnConfig[];
  records: Record<string, unknown>[];
  filteredRecords: Record<string, unknown>[];
  loading: boolean;
  tableError: string;
  onEdit: (record: Record<string, unknown>) => void;
  onDelete: (record: Record<string, unknown>) => void;
  /** Clicking a row/card opens a read-only preview of the record. */
  onPreview?: (record: Record<string, unknown>) => void;
  /** Override the empty-state copy (server search can have zero rows on page 1). */
  emptyMessage?: string;
  /** True during a background refresh: rows stay visible, slightly dimmed. */
  refreshing?: boolean;
  /** When set, the empty state offers an add action (first-record guidance). */
  onAdd?: () => void;
  addLabel?: string;
}

export function AdminEntityRecordList({
  title,
  columns,
  records,
  filteredRecords,
  loading,
  tableError,
  onEdit,
  onDelete,
  onPreview,
  emptyMessage,
  refreshing = false,
  onAdd,
  addLabel,
}: AdminEntityRecordListProps) {
  const emptyText =
    emptyMessage || (records.length === 0 ? "هنوز موردی ثبت نشده است." : "نتیجه‌ای پیدا نشد.");

  const addButton = onAdd ? (
    <button type="button" onClick={onAdd} className="ds-btn ds-btn--primary ds-btn--sm mt-3">
      {addLabel || "افزودن مورد جدید"}
    </button>
  ) : null;
  return (
    <>
      <div
        className={cn(
          "hidden overflow-hidden rounded-2xl border border-secondary/60 bg-card transition-opacity duration-200 md:block",
          refreshing && "opacity-60",
        )}
        aria-busy={loading || refreshing}
      >
        <div className="max-h-[calc(100dvh-13rem)] overflow-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-secondary/60">
                {columns.map((c) => (
                  <th key={c.key} className="sticky top-0 z-10 bg-card px-3 py-2 text-right font-body text-[11px] font-bold text-muted-foreground">
                    {c.label}
                  </th>
                ))}
                <th className="sticky top-0 z-10 bg-card px-3 py-2 text-left font-body text-[11px] font-bold text-muted-foreground">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <>
                  <tr>
                    <td colSpan={columns.length + 1} className="px-3 pb-0.5 pt-3" role="status">
                      <span className="sr-only">در حال بارگذاری اطلاعات…</span>
                    </td>
                  </tr>
                  {[0, 1, 2, 3, 4].map((row) => (
                    <tr key={row} aria-hidden="true" className="border-b border-secondary/40 last:border-0">
                      {columns.map((c) => (
                        <td key={c.key} className="px-3 py-1.5">
                          <div
                            className="h-3.5 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none"
                            style={{ width: `${55 + ((row * 7 + c.key.length * 3) % 40)}%`, animationDelay: `${row * 90}ms` }}
                          />
                        </td>
                      ))}
                      <td className="px-3 py-1.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="h-7 w-7 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                          <div className="h-7 w-7 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </>
              ) : tableError ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-3 py-10 text-center font-body text-xs text-destructive">
                    بارگذاری ناموفق بود.
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-3 py-10 text-center font-body text-xs text-muted-foreground">
                    <p>{emptyText}</p>
                    {addButton}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => (
                  <tr
                    key={String(record.id)}
                    tabIndex={onPreview ? 0 : undefined}
                    onClick={onPreview ? () => onPreview(record) : undefined}
                    onKeyDown={
                      onPreview
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onPreview(record);
                            }
                          }
                        : undefined
                    }
                    className={cn(
                      "border-b border-secondary/40 last:border-0 hover:bg-background/40",
                      onPreview && "cursor-pointer",
                    )}
                  >
                    {columns.map((c) => (
                      <td key={c.key} className="px-3 py-1.5 align-middle font-body text-xs text-foreground">
                        {c.render ? c.render(record[c.key], record) : (record[c.key] != null ? String(record[c.key]) : "—")}
                      </td>
                    ))}
                    <td className="px-3 py-1.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(record);
                          }}
                          aria-label={`ویرایش ${String(record.name || record.title || record.code || "این مورد")}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(record);
                          }}
                          aria-label={`حذف ${String(record.name || record.title || record.code || "این مورد")}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div
        className={cn(
          "grid grid-cols-2 gap-2.5 transition-opacity duration-200 md:hidden",
          refreshing && "opacity-60",
        )}
        aria-label={`فهرست ${title}`}
        aria-busy={loading || refreshing}
      >
        {!loading && !tableError && filteredRecords.length === 0 && (
          <div className="col-span-2 rounded-2xl border border-secondary/60 bg-card px-4 py-10 text-center font-body text-sm text-muted-foreground">
            <p>{emptyText}</p>
            {addButton}
          </div>
        )}
        {loading && (
          <div className="col-span-2 grid grid-cols-2 gap-2.5" role="status">
            <span className="sr-only">در حال بارگذاری اطلاعات…</span>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} aria-hidden="true" className="rounded-xl border border-secondary/60 bg-card p-2.5">
                <div className="mb-2.5 h-20 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" style={{ animationDelay: `${row * 120}ms` }} />
                <div className="mb-2 h-3.5 w-3/4 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none" />
                <div className="h-3 w-1/2 animate-pulse rounded-md bg-secondary/40 motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        )}
        {!loading && !tableError && filteredRecords.map((record) => {
          const titleValue = String(record.name || record.title || record.code || record.slug || record.id || "این مورد");
          const titleKey = ["name", "title", "code", "slug"].find((key) => record[key] != null);
          const imageColumn = columns.find((c) => /image|cover/i.test(c.key));
          const detailColumns = columns.filter((c) => c !== imageColumn && c.key !== titleKey);
          return (
            <article
              key={String(record.id)}
              tabIndex={onPreview ? 0 : undefined}
              onClick={onPreview ? () => onPreview(record) : undefined}
              onKeyDown={
                onPreview
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onPreview(record);
                      }
                    }
                  : undefined
              }
              className={cn(
                "flex min-w-0 flex-col gap-1.5 rounded-xl border border-secondary/60 bg-card p-2",
                onPreview && "cursor-pointer active:border-primary/60",
              )}
            >
              {imageColumn && record[imageColumn.key] ? (
                <div className="min-w-0">
                  {imageColumn.render ? imageColumn.render(record[imageColumn.key], record) : null}
                </div>
              ) : null}
              <div className="flex min-w-0 items-start justify-between gap-1.5">
                <h2 className="min-w-0 line-clamp-2 font-display text-[12px] font-bold leading-5 text-foreground">{titleValue}</h2>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                            e.stopPropagation();
                            onEdit(record);
                          }}
                    aria-label={`ویرایش ${titleValue}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                            e.stopPropagation();
                            onDelete(record);
                          }}
                    aria-label={`حذف ${titleValue}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              {detailColumns.length ? (
                <dl className="space-y-1">
                  {detailColumns.map((column) => (
                    <div key={column.key} className="flex min-w-0 items-baseline gap-1.5 font-body text-[11px] leading-5">
                      <dt className="shrink-0 text-muted-foreground">{column.label}:</dt>
                      <dd className="min-w-0 truncate text-foreground">
                        {column.render
                          ? column.render(record[column.key], record)
                          : record[column.key] != null
                            ? String(record[column.key])
                            : "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </article>
          );
        })}
      </div>
    </>
  );
}
