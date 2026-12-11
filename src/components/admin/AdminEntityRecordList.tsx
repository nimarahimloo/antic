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
  emptyMessage,
  refreshing = false,
  onAdd,
  addLabel,
}: AdminEntityRecordListProps) {
  const emptyText =
    emptyMessage || (records.length === 0 ? "هنوز موردی ثبت نشده است." : "نتیجه‌ای برای این جستجو پیدا نشد.");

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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-secondary/60">
                {columns.map((c) => (
                  <th key={c.key} className="px-4 py-3 text-right font-body text-xs text-muted-foreground">
                    {c.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-left font-body text-xs text-muted-foreground">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <>
                  <tr>
                    <td colSpan={columns.length + 1} className="px-4 pb-1 pt-4" role="status">
                      <span className="sr-only">در حال بارگذاری اطلاعات…</span>
                    </td>
                  </tr>
                  {[0, 1, 2, 3, 4].map((row) => (
                    <tr key={row} aria-hidden="true" className="border-b border-secondary/40 last:border-0">
                      {columns.map((c) => (
                        <td key={c.key} className="px-4 py-3">
                          <div
                            className="h-4 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none"
                            style={{ width: `${55 + ((row * 7 + c.key.length * 3) % 40)}%`, animationDelay: `${row * 90}ms` }}
                          />
                        </td>
                      ))}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-8 w-8 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                          <div className="h-8 w-8 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </>
              ) : tableError ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-16 text-center font-body text-sm text-destructive">
                    بارگذاری اطلاعات ناموفق بود. برای تلاش دوباره از پیام خطای بالا استفاده کنید.
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-16 text-center font-body text-sm text-muted-foreground">
                    <p>{emptyText}</p>
                    {addButton}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => (
                  <tr key={String(record.id)} className="border-b border-secondary/40 last:border-0 hover:bg-background/40">
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3 align-middle font-body text-xs text-foreground">
                        {c.render ? c.render(record[c.key], record) : (record[c.key] != null ? String(record[c.key]) : "—")}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(record)}
                          aria-label={`ویرایش ${String(record.name || record.title || record.code || "این مورد")}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(record)}
                          aria-label={`حذف ${String(record.name || record.title || record.code || "این مورد")}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
        className={cn("space-y-3 transition-opacity duration-200 md:hidden", refreshing && "opacity-60")}
        aria-label={`فهرست ${title}`}
        aria-busy={loading || refreshing}
      >
        {!loading && !tableError && filteredRecords.length === 0 && (
          <div className="rounded-2xl border border-secondary/60 bg-card px-4 py-10 text-center font-body text-sm text-muted-foreground">
            <p>{emptyText}</p>
            {addButton}
          </div>
        )}
        {loading && (
          <div className="space-y-3" role="status">
            <span className="sr-only">در حال بارگذاری اطلاعات…</span>
            {[0, 1, 2].map((row) => (
              <div key={row} aria-hidden="true" className="rounded-2xl border border-secondary/60 bg-card p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="h-4 w-1/3 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none" style={{ animationDelay: `${row * 120}ms` }} />
                  <div className="flex gap-2">
                    <div className="h-11 w-11 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                    <div className="h-11 w-11 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="h-14 animate-pulse rounded-lg bg-secondary/40 motion-reduce:animate-none" />
                  <div className="h-14 animate-pulse rounded-lg bg-secondary/40 motion-reduce:animate-none" />
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && !tableError && filteredRecords.map((record) => {
          const titleValue = String(record.name || record.title || record.code || record.slug || record.id || "این مورد");
          return (
            <article key={String(record.id)} className="min-w-0 rounded-2xl border border-secondary/60 bg-card p-3 sm:p-4">
              <div className="mb-3 flex min-w-0 items-start justify-between gap-3">
                <h2 className="min-w-0 break-words font-display text-sm font-bold text-foreground">{titleValue}</h2>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(record)}
                    aria-label={`ویرایش ${titleValue}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(record)}
                    aria-label={`حذف ${titleValue}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <dl className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                {columns.map((column) => (
                  <div key={column.key} className="min-w-0 rounded-lg bg-background/50 px-3 py-2">
                    <dt className="mb-1 font-body text-xs text-muted-foreground">{column.label}</dt>
                    <dd className="min-w-0 break-words font-body text-sm text-foreground">
                      {column.render
                        ? column.render(record[column.key], record)
                        : record[column.key] != null
                          ? String(record[column.key])
                          : "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </div>
    </>
  );
}
