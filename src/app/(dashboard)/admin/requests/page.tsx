"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { Trash2 } from "lucide-react";
import { adminToast, adminToasts } from "@/lib/adminToast";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { RecordPreviewDialog } from "@/components/admin/RecordPreviewDialog";

const STATUS_OPTIONS = [
  { value: "new", label: "جدید" },
  { value: "contacted", label: "تماس گرفته شد" },
  { value: "done", label: "پایان‌یافته" },
];

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);

  // Confirmation dialogs
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    api.entities.ConsultationRequest
      .list("-created_date", 300)
      .then((data) => setRequests((data || []) as Record<string, unknown>[]))
      .catch((err) => {
        console.error("Failed to load requests:", err);
        setRequests([]);
        setError(apiErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    (async () => {
      await load();
    })();
  }, [load]);

  async function setStatus(record: Record<string, unknown>, status: string) {
    const prev = record.status;
    setRequests((rs) => rs.map((r) => (r.id === record.id ? { ...r, status } : r)));
    try {
      await api.entities.ConsultationRequest.update(String(record.id), { status });
      const label = STATUS_OPTIONS.find((s) => s.value === status)?.label || status;
      adminToasts.statusChanged("درخواست", String(record.name || ""), label);
    } catch (err) {
      setRequests((rs) => rs.map((r) => (r.id === record.id ? { ...r, status: prev } : r)));
      adminToast("error", "درخواست", apiErrorMessage(err));
    }
  }

  async function remove(record: Record<string, unknown>) {
    const confirmed = await confirm({
      title: "حذف درخواست مشاوره",
      description: `آیا مطمئن هستید که می‌خواهید درخواست «${String(record.name)}» حذف شود؟ این عمل بازگشت‌پذیر نیست.`,
      confirmLabel: "حذف",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      await api.entities.ConsultationRequest.delete(String(record.id));
      setRequests((rs) => rs.filter((r) => r.id !== record.id));
      adminToasts.deleted("درخواست", String(record.name || ""));
    } catch (err) {
      adminToast("error", "درخواست", apiErrorMessage(err));
    }
  }

  const filtered =
    filter === "all" ? requests : requests.filter((r) => (String(r.status || "new")) === filter);
  const count = (s: string) => requests.filter((r) => String(r.status || "new") === s).length;

  const chips = [
    { value: "all", label: `همه (${requests.length})` },
    ...STATUS_OPTIONS.map((s) => ({ ...s, label: `${s.label} (${count(s.value)})` })),
  ];

  return (
    <div>
      <div className="mb-4">
        <h1 className="font-display text-xl font-black text-foreground">درخواست‌های مشاوره</h1>
        <p
          className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 py-0.5 font-body text-[11px] text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {loading ? "در حال بارگذاری…" : `${requests.length.toLocaleString("fa-IR")} درخواست ثبت‌شده`}
        </p>
      </div>

      {error && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
          <p className="font-body text-xs text-destructive">{error}</p>
          <button type="button" onClick={load} className="btn-ghost-gold px-2.5 py-1 text-[11px]">
            تلاش دوباره
          </button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-1.5">
        {chips.map((s) => (
          <button
            type="button"
            key={s.value}
            onClick={() => setFilter(s.value)}
            className={`rounded-full border px-3 py-1.5 font-body text-[11px] transition-colors ${
              filter === s.value
                ? "border-primary bg-primary/10 text-primary"
                : "border-secondary/60 text-muted-foreground hover:border-primary/50"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-secondary/60 bg-card xl:block">
        <div className="max-h-[calc(100dvh-13rem)] overflow-auto">
          <table className="w-full min-w-[680px]">
            <thead>
              <tr className="border-b border-secondary/60">
                {["نام", "شماره تماس", "مرجع", "نوع فضا", "توضیحات", "تاریخ", "وضعیت", ""].map((h) => (
                  <th key={h} className="sticky top-0 z-10 bg-card px-3 py-2 text-right font-body text-[11px] font-bold text-muted-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <>
                  <tr>
                    <td colSpan={8} className="px-3 pb-0.5 pt-3" role="status">
                      <span className="sr-only">در حال بارگذاری درخواست‌ها…</span>
                    </td>
                  </tr>
                  {[0, 1, 2, 3].map((row) => (
                    <tr key={row} aria-hidden="true" className="border-b border-secondary/40 last:border-0">
                      {[0, 1, 2, 3, 4, 5].map((cell) => (
                        <td key={cell} className="px-3 py-1.5">
                          <div
                            className="h-3.5 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none"
                            style={{ width: `${50 + ((row * 11 + cell * 7) % 45)}%`, animationDelay: `${row * 90}ms` }}
                          />
                        </td>
                      ))}
                      <td className="px-3 py-1.5">
                        <div className="h-7 w-20 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="ms-auto h-7 w-7 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                      </td>
                    </tr>
                  ))}
                </>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center font-body text-xs text-muted-foreground">
                    درخواستی یافت نشد.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr
                    key={String(r.id)}
                    tabIndex={0}
                    onClick={() => setPreview(r)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setPreview(r);
                      }
                    }}
                    className="cursor-pointer border-b border-secondary/40 transition-colors last:border-0 hover:bg-background/40"
                  >
                    <td className="px-3 py-1.5 font-display text-xs font-bold text-foreground">{String(r.name)}</td>
                    <td className="px-3 py-1.5">
                      <a href={`tel:${String(r.phone)}`} onClick={(e) => e.stopPropagation()} dir="ltr" className="font-body text-xs text-primary">
                        {String(r.phone)}
                      </a>
                    </td>
                    <td className="px-3 py-1.5 font-body text-xs text-muted-foreground">{String(r.reference || "—")}</td>
                    <td className="px-3 py-1.5 font-body text-xs text-muted-foreground">{String(r.space_type || "—")}</td>
                    <td className="max-w-[200px] truncate px-3 py-1.5 font-body text-xs text-muted-foreground" title={String(r.message)}>
                      {String(r.message || "—")}
                    </td>
                    <td className="px-3 py-1.5 font-body text-xs text-muted-foreground">
                      {r.created_date ? new Date(String(r.created_date)).toLocaleDateString("fa-IR") : "—"}
                    </td>
                    <td className="px-3 py-1.5">
                      <select
                        value={String(r.status || "new")}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setStatus(r, e.target.value)}
                        className="rounded-lg border border-secondary bg-background px-2 py-1 font-body text-[11px] text-foreground outline-none focus:border-primary"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-1.5 text-left">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void remove(r);
                        }}
                        aria-label="حذف"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:hidden" aria-label="فهرست درخواست‌ها">
        {loading ? (
          <div className="col-span-full space-y-3 sm:col-span-2" role="status">
            <span className="sr-only">در حال بارگذاری درخواست‌ها…</span>
            {[0, 1, 2].map((row) => (
              <div key={row} aria-hidden="true" className="rounded-2xl border border-secondary/60 bg-card p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="h-4 w-1/3 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none" style={{ animationDelay: `${row * 120}ms` }} />
                  <div className="h-4 w-16 animate-pulse rounded-md bg-secondary/40 motion-reduce:animate-none" />
                </div>
                <div className="mb-3 h-16 animate-pulse rounded-lg bg-secondary/40 motion-reduce:animate-none" />
                <div className="h-11 animate-pulse rounded-lg bg-secondary/40 motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-secondary/60 bg-card px-4 py-10 text-center font-body text-sm text-muted-foreground sm:col-span-2">
            درخواستی یافت نشد.
          </div>
        ) : (
          filtered.map((request) => {
            const name = String(request.name || "بدون نام");
            const requestId = String(request.id);
            return (
              <article
                key={requestId}
                tabIndex={0}
                onClick={() => setPreview(request)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPreview(request);
                  }
                }}
                className="min-w-0 cursor-pointer space-y-2.5 rounded-2xl border border-secondary/60 bg-card p-2.5 active:border-primary/60 sm:p-3"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words font-display text-sm font-bold text-foreground">{name}</h2>
                    <a href={`tel:${String(request.phone || "")}`} onClick={(e) => e.stopPropagation()} dir="ltr" className="mt-1 inline-block break-all font-body text-sm text-primary">
                      {String(request.phone || "شمارهٔ تماس ثبت نشده")}
                    </a>
                  </div>
                  <time className="shrink-0 text-xs text-muted-foreground">
                    {request.created_date ? new Date(String(request.created_date)).toLocaleDateString("fa-IR") : "—"}
                  </time>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div className="min-w-0 rounded-lg bg-background/50 p-2">
                    <dt className="text-muted-foreground">مرجع</dt>
                    <dd className="mt-1 break-words text-foreground">{String(request.reference || "—")}</dd>
                  </div>
                  <div className="min-w-0 rounded-lg bg-background/50 p-2">
                    <dt className="text-muted-foreground">نوع فضا</dt>
                    <dd className="mt-1 break-words text-foreground">{String(request.space_type || "—")}</dd>
                  </div>
                </dl>

                <div className="min-w-0 rounded-lg border border-secondary/50 bg-background/40 p-3">
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">توضیحات درخواست</p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{String(request.message || "توضیحی ثبت نشده است.")}</p>
                </div>

                <div className="flex items-center gap-2 border-t border-secondary/50 pt-3">
                  <select
                    aria-label={`تغییر وضعیت درخواست ${name}`}
                    value={String(request.status || "new")}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setStatus(request, e.target.value)}
                    className="min-h-11 min-w-0 flex-1 rounded-lg border border-secondary bg-background px-3 py-2 font-body text-sm text-foreground"
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status.value} value={status.value}>{status.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void remove(request);
                    }}
                    aria-label={`حذف درخواست ${name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {preview ? (
        <RecordPreviewDialog
          open={Boolean(preview)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
          title={String(preview.name || "درخواست مشاوره")}
          items={[
            ...(preview.phone
              ? [
                  {
                    label: "شماره تماس",
                    value: (
                      <a href={`tel:${String(preview.phone)}`} dir="ltr" className="text-primary">
                        {String(preview.phone)}
                      </a>
                    ),
                  },
                ]
              : []),
            {
              label: "وضعیت",
              value:
                STATUS_OPTIONS.find((s) => s.value === String(preview.status || "new"))?.label ||
                String(preview.status || "new"),
            },
            ...(preview.reference ? [{ label: "مرجع", value: String(preview.reference) }] : []),
            ...(preview.space_type ? [{ label: "نوع فضا", value: String(preview.space_type) }] : []),
            ...(preview.created_date
              ? [{ label: "تاریخ ثبت", value: new Date(String(preview.created_date)).toLocaleDateString("fa-IR") }]
              : []),
            ...(preview.message ? [{ label: "توضیحات", value: String(preview.message), wide: true }] : []),
          ]}
          onDelete={() => {
            const record = preview;
            setPreview(null);
            void remove(record);
          }}
        />
      ) : null}

      {dialogState.open && dialogState.options && (
        <ConfirmationDialog
          open={dialogState.open}
          onOpenChange={handleCancel}
          title={dialogState.options.title}
          description={dialogState.options.description}
          confirmLabel={dialogState.options.confirmLabel}
          cancelLabel={dialogState.options.cancelLabel}
          variant={dialogState.options.variant}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
}
