"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { api } from "@/api";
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
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const wasRunningRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    // Guard against stale bundles where the method may be missing.
    if (typeof api.render.batchStatus !== "function") return null;
    try {
      const next = (await api.render.batchStatus()) as BatchState;
      setStatus(next);
      return next;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    if (typeof api.render.batchStatus !== "function") return;
    api.render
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
    if (typeof api.render.startBatch !== "function") {
      setError("نسخه برنامه قدیمی است؛ صفحه را تازه‌سازی کنید یا سرور توسعه را یک‌بار ری‌استارت کنید.");
      return;
    }
    setStarting(true);
    try {
      const res = (await api.render.startBatch({ regenerate, limit })) as {
        queued?: number;
        state?: BatchState;
      };
      if (res?.state) setStatus(res.state);
      else await fetchStatus();
      if (!res?.queued) {
        adminToasts.info("مدلی برای تولید یافت نشد؛ همه مدل‌ها نمای نصب دارند.");
      } else {
        adminToasts.success(`صف تولید با ${faNumber(res.queued)} مدل شروع شد`);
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
        همه مدل‌های کاتالوگ که نمای نصب ندارند، رد شده‌اند یا در انتظار بازبینی‌اند، با قالب سبز
        دسته‌شان ترکیب می‌شوند؛ خروجی‌ها در صف «بازبینی هوشمند» پایین همین صفحه قرار می‌گیرند.
      </p>

      {error ? (
        <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive" role="alert">
          {error}
        </p>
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
          بازتولید همه (حتی تأییدشده‌ها)
        </label>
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
        <button
          type="button"
          onClick={handleStart}
          disabled={running || starting}
          className="btn-gold inline-flex items-center gap-2 disabled:opacity-50"
        >
          {running || starting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden />
          )}
          {running ? "در حال تولید…" : "شروع تولید گروهی"}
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
              خروجی‌های جدید در صف «بازبینی هوشمند نماهای واقعی» پایین صفحه قرار گرفته‌اند.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
