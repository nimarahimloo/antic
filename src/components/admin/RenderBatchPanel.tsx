"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Images, Loader2, Sparkles, X } from "lucide-react";
import { renderApi, type RenderFabric } from "@/api/render";
import { FabricPicker } from "@/components/admin/FabricPicker";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { cn } from "@/lib/utils";

interface BatchState {
  running: boolean;
  processed: number;
  failed: number;
  total: number;
  lastError?: string;
  currentModelId?: string;
  startedAt?: number;
  avgScore?: number;
  failedModels?: Array<{ id: string; code?: string | null; name?: string | null; error: string }>;
}

const LIMIT_OPTIONS = [50, 200, 500, 1000];

function faNumber(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("fa-IR") : "۰";
}

/**
 * Batch generation of install views: every catalog fabric model without an
 * approved/pending output is composited onto its category green template;
 * results land in the smart-review queue below (InstallReviewManager).
 */
export default function RenderBatchPanel() {
  const [status, setStatus] = useState<BatchState | null>(null);
  const [regenerate, setRegenerate] = useState(false);
  const [limit, setLimit] = useState(200);
  const [mode, setMode] = useState<"queue" | "selected">("queue");
  const [selectedFabrics, setSelectedFabrics] = useState<RenderFabric[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const wasRunningRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    // Guard against stale bundles where the method may be missing.
    if (typeof renderApi.batchStatus !== "function") return null;
    try {
      const next = (await renderApi.batchStatus()) as BatchState;
      setStatus(next);
      return next;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    if (typeof renderApi.batchStatus !== "function") return;
    renderApi
      .batchStatus()
      .then((next) => {
        if (alive) setStatus(next as BatchState);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const running = Boolean(status?.running);

  // Poll while a batch is running; on completion, refresh the review queue.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      void fetchStatus();
    }, 2500);
    return () => clearInterval(timer);
  }, [running, fetchStatus]);

  useEffect(() => {
    if (running) {
      wasRunningRef.current = true;
      return;
    }
    if (wasRunningRef.current) {
      wasRunningRef.current = false;
      adminToasts.success("تولید گروهی نماهای نصب پایان یافت");
      window.dispatchEvent(new Event("antic:install-batch-done"));
    }
  }, [running]);

  const handleStart = async () => {
    setError("");
    if (mode === "selected" && selectedFabrics.length === 0) {
      setError("برای تولید، حداقل یک پارچه انتخاب کنید.");
      return;
    }
    if (typeof renderApi.startBatch !== "function") {
      setError("نسخه برنامه قدیمی است؛ صفحه را تازه‌سازی کنید یا سرور توسعه را یک‌بار ری‌استارت کنید.");
      return;
    }
    setStarting(true);
    try {
      const res = (await renderApi.startBatch(
        mode === "selected"
          ? { regenerate, model_ids: selectedFabrics.map((fabric) => fabric.id) }
          : { regenerate, limit },
      )) as {
        queued?: number;
        state?: BatchState;
      };
      if (res?.state) setStatus(res.state);
      else await fetchStatus();
      if (!res?.queued) {
        adminToasts.info(
          mode === "selected"
            ? "پارچه‌های انتخاب‌شده قابل تولید نبودند؛ تصویر پارچه و قالب سبز را بررسی کنید."
            : "مدلی برای تولید یافت نشد؛ همه مدل‌ها نمای نصب دارند.",
        );
      } else {
        adminToasts.success(`صف تولید با ${faNumber(res.queued)} پارچه شروع شد`);
      }
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setStarting(false);
    }
  };

  const total = status?.total ?? 0;
  const done = (status?.processed ?? 0) + (status?.failed ?? 0);
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

  return (
    <div className="mt-6 rounded-2xl border border-secondary/60 bg-card p-5">
      <span className="eyebrow mb-2 block">تولید گروهی نماهای نصب</span>
      <p className="mb-4 text-xs leading-6 text-muted-foreground">
        رندر از <strong>تصویر پارچهٔ هر مدل</strong> روی قالب سبز دستهٔ خودش ساخته می‌شود. می‌توانید
        صف خودکار مدل‌های بدون نما را اجرا کنید یا خودتان پارچه‌ها را از کتابخانه انتخاب کنید.
        خروجی‌ها در صف «بازبینی» پایین همین صفحه قرار می‌گیرند و فقط پس از تأیید به مشتری نمایش
        داده می‌شوند.
      </p>

      {error ? (
        <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div
        className="mb-4 inline-flex rounded-xl border border-secondary/70 bg-background p-1"
        role="tablist"
        aria-label="منبع تولید نمای نصب"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "queue"}
          onClick={() => setMode("queue")}
          disabled={running || starting}
          className={cn(
            "min-h-10 rounded-lg px-3 font-body text-xs transition-colors disabled:opacity-50",
            mode === "queue" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          صف خودکار
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "selected"}
          onClick={() => setMode("selected")}
          disabled={running || starting}
          className={cn(
            "min-h-10 rounded-lg px-3 font-body text-xs transition-colors disabled:opacity-50",
            mode === "selected" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          انتخاب از پارچه‌ها
        </button>
      </div>

      {mode === "selected" ? (
        <div className="mb-4 rounded-xl border border-secondary/60 bg-background p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              disabled={running || starting}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-3 font-body text-xs font-bold text-primary disabled:opacity-50"
            >
              <Images className="h-4 w-4" aria-hidden />
              {selectedFabrics.length ? "تغییر پارچه‌های انتخاب‌شده" : "انتخاب پارچه از کتابخانه"}
            </button>
            <span className="font-body text-xs text-muted-foreground" role="status" aria-live="polite">
              {selectedFabrics.length > 0
                ? `${faNumber(selectedFabrics.length)} پارچه انتخاب شده است.`
                : "هنوز پارچه‌ای انتخاب نشده است."}
            </span>
          </div>
          {selectedFabrics.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedFabrics.map((fabric) => (
                <span
                  key={fabric.id}
                  className="inline-flex max-w-full items-center gap-1 rounded-lg border border-secondary/70 bg-card px-2 py-1 font-body text-xs text-foreground"
                >
                  <span className="truncate" dir="ltr">
                    {fabric.code}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedFabrics((prev) => prev.filter((item) => item.id !== fabric.id))
                    }
                    disabled={running || starting}
                    aria-label={`حذف پارچهٔ ${fabric.code} از انتخاب`}
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-body text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={regenerate}
            onChange={(e) => setRegenerate(e.target.checked)}
            disabled={running || starting}
            className="h-5 w-5 shrink-0"
            style={{ accentColor: "hsl(var(--primary))" }}
          />
          {mode === "selected" ? "بازتولید حتی نماهای تأییدشده" : "بازتولید همه (حتی تأییدشده‌ها)"}
        </label>
        {mode === "queue" ? (
          <div>
            <label htmlFor="render-batch-limit" className="mb-1 block font-body text-xs text-muted-foreground">
              حداکثر مدل
            </label>
            <select
              id="render-batch-limit"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              disabled={running || starting}
              className="min-h-11 rounded-xl border border-secondary bg-background px-3 py-2 font-body text-sm text-foreground"
            >
              {LIMIT_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {faNumber(n)} مدل
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <button
          type="button"
          onClick={handleStart}
          disabled={running || starting || (mode === "selected" && selectedFabrics.length === 0)}
          className="btn-gold inline-flex items-center gap-2 disabled:opacity-50"
        >
          {running || starting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden />
          )}
          {running
            ? "در حال تولید…"
            : mode === "selected"
              ? `تولید برای ${faNumber(selectedFabrics.length)} پارچه`
              : "شروع تولید گروهی"}
        </button>
      </div>

      {status && (running || total > 0) ? (
        <div className="mt-4 space-y-3">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="پیشرفت تولید گروهی"
            className="h-2.5 overflow-hidden rounded-full bg-secondary/60"
          >
            <div
              className={cn("h-full rounded-full bg-primary transition-[width] duration-500", !running && "opacity-60")}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2 font-body text-xs" role="status" aria-live="polite">
            <span className="rounded-full border border-secondary/70 px-2.5 py-1 text-muted-foreground">
              {running ? "در حال اجرا" : "پایان یافته"} — {faNumber(done)} از {faNumber(total)} مدل
            </span>
            <span className="rounded-full border border-secondary/70 px-2.5 py-1 text-muted-foreground">
              موفق: {faNumber(status.processed)}
            </span>
            <span className="rounded-full border border-destructive/40 px-2.5 py-1 text-destructive">
              ناموفق: {faNumber(status.failed)}
            </span>
            {status.avgScore ? (
              <span className="rounded-full border border-primary/50 px-2.5 py-1 text-primary">
                امتیاز میانگین: {faNumber(status.avgScore)}/۱۰
              </span>
            ) : null}
          </div>
          {status.lastError ? (
            <p className="font-body text-xs text-destructive" role="alert">
              آخرین خطا: {status.lastError}
            </p>
          ) : null}
          {status.failedModels && status.failedModels.length > 0 ? (
            <ul className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-destructive/30 bg-destructive/5 p-3" aria-label="مدل‌های ناموفق">
              {status.failedModels.map((f) => (
                <li key={f.id} className="font-body text-xs leading-5 text-destructive">
                  <span className="font-bold">{f.code || f.name || f.id}</span> — {f.error}
                </li>
              ))}
            </ul>
          ) : null}
          {!running ? (
            <p className="font-body text-xs text-muted-foreground">
              خروجی‌های جدید در صف «بازبینی نماهای تولیدشده» پایین صفحه قرار گرفته‌اند.
            </p>
          ) : null}
        </div>
      ) : null}

      <FabricPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selected={selectedFabrics}
        onConfirm={(items) => {
          setSelectedFabrics(items);
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
