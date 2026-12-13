"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Columns2, Loader2, RefreshCw, X } from "lucide-react";
import RenderCompareDialog from "@/components/admin/RenderCompareDialog";
import { OptimizedImage } from "@/components/ui/image";
import { GeneratingImageFrame } from "@/components/ui/GeneratingImageFrame";
import { ImageLightbox, type LightboxImage } from "@/components/ui/ImageLightbox";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";

const BADGE = {
  approved: ["تأییدشده", "border-primary/60 text-primary"],
  rejected: ["ردشده", "border-destructive/60 text-destructive"],
} as const;

interface CurtainModelRow {
  id: string;
  code: string;
  name: string;
  image?: string;
  install_image?: string;
  install_status?: string;
  install_score?: number | null;
  install_review?: string;
  category_slug?: string;
  categorySlug?: string;
  subcategory?: string;
  fabric?: string;
  updated_date?: string;
}

/** A render belongs to the review queue only while it awaits a decision. */
function isQueueStatus(status?: string | null): boolean {
  return !status || status === "pending";
}

export function InstallReviewManager() {
  const [rows, setRows] = useState<CurtainModelRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [compare, setCompare] = useState<CurtainModelRow | null>(null);
  const [preview, setPreview] = useState<LightboxImage | null>(null);
  const [error, setError] = useState("");
  const [failedInstalls, setFailedInstalls] = useState<Record<string, boolean>>({});

  // Confirmation dialogs for approve/reject/regenerate
  const {
    confirm,
    dialogState: approveDialogState,
    handleConfirm: handleApproveConfirm,
    handleCancel: handleApproveCancel,
  } = useConfirmation();
  const {
    confirm: confirmReject,
    dialogState: rejectDialogState,
    handleConfirm: handleRejectConfirm,
    handleCancel: handleRejectCancel,
  } = useConfirmation();
  const {
    confirm: confirmRegenerate,
    dialogState: regenerateDialogState,
    handleConfirm: handleRegenerateConfirm,
    handleCancel: handleRegenerateCancel,
  } = useConfirmation();

  const reload = useCallback(async () => {
    // Review queue = renders still awaiting a decision. Approved renders go
    // live for customers and rejected ones stay hidden, so neither belongs
    // in this list. The status-filtered query covers the whole queue; a
    // recent-rows sweep merged in afterwards also surfaces legacy renders
    // whose status was never set (null).
    try {
      const [pendingRes, recentRes] = await Promise.allSettled([
        api.entities.CurtainModel.filter(
          { install_status: "pending" },
          { limit: 200, sort: "-updated_date" },
        ),
        api.entities.CurtainModel.list("-updated_date", 200),
      ]);
      if (pendingRes.status === "rejected" && recentRes.status === "rejected") {
        throw recentRes.reason;
      }
      const byId = new Map<string, CurtainModelRow>();
      const collect = (list: unknown) => {
        const arr = (Array.isArray(list) ? list : []) as CurtainModelRow[];
        for (const m of arr) {
          if (!m?.id || !m.install_image || !isQueueStatus(m.install_status)) continue;
          byId.set(m.id, m);
        }
      };
      if (recentRes.status === "fulfilled") collect(recentRes.value);
      if (pendingRes.status === "fulfilled") collect(pendingRes.value);
      const sorted = [...byId.values()].sort((a, b) =>
        String(b.updated_date ?? "").localeCompare(String(a.updated_date ?? "")),
      );
      setRows(sorted);
      setError("");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }, []);

  const handleReload = useCallback(() => {
    setError("");
    reload();
  }, [reload]);

  useEffect(() => {
    void reload(); // eslint-disable-line react-hooks/set-state-in-effect -- async fetch, state lands after await
  }, [reload]);

  // Refresh the queue when a batch generation finishes elsewhere on the page.
  useEffect(() => {
    const onBatchDone = () => reload();
    window.addEventListener("antic:install-batch-done", onBatchDone);
    return () => window.removeEventListener("antic:install-batch-done", onBatchDone);
  }, [reload]);

  const act = useCallback(
    async (id: string, task: () => Promise<void>, opts?: { removeFromQueue?: boolean }) => {
      setBusy(id);
      setError("");
      try {
        await task();
        if (opts?.removeFromQueue) {
          // Leave the review queue immediately; the reload below confirms it
          // against the server state.
          setRows((prev) => (prev ? prev.filter((r) => r.id !== id) : prev));
        }
        await reload();
      } catch (err) {
        const message = apiErrorMessage(err);
        setError(message);
        adminToasts.error(message);
        throw err;
      } finally {
        setBusy(null);
      }
    },
    [reload],
  );

  const setStatus = (m: CurtainModelRow, install_status: string) =>
    act(m.id, () => api.entities.CurtainModel.update(m.id, { install_status }) as Promise<void>, {
      removeFromQueue: true,
    });

  const regenerate = (m: CurtainModelRow) =>
    act(m.id, () => api.functions.invoke("generateInstallImage", { model_id: m.id, regenerate: true }) as Promise<void>);

  const handleApprove = async (m: CurtainModelRow) => {
    const confirmed = await confirm({
      title: "تأیید نمای نصب",
      description: `آیا مطمئن هستید که می‌خواهید نمای نصب مدل «${m.code}» تأیید شود؟ این نما برای مشتریان قابل مشاهده خواهد بود.`,
      confirmLabel: "تأیید",
      cancelLabel: "انصراف",
      variant: "primary",
    });
    if (!confirmed) return;
    try {
      await setStatus(m, "approved");
      adminToasts.approved("نمای نصب", m.code);
    } catch {
      // act surfaces the failure inline and with an error toast.
    }
  };

  const handleReject = async (m: CurtainModelRow) => {
    const confirmed = await confirmReject({
      title: "رد نمای نصب",
      description: `آیا مطمئن هستید که می‌خواهید نمای نصب مدل «${m.code}» رد شود؟ این نما برای مشتریان مخفی می‌ماند.`,
      confirmLabel: "رد",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;
    try {
      await setStatus(m, "rejected");
      adminToasts.rejected("نمای نصب", m.code);
    } catch {
      // act surfaces the failure inline and with an error toast.
    }
  };

  const handleRegenerate = async (m: CurtainModelRow) => {
    const confirmed = await confirmRegenerate({
      title: "بازتولید نمای نصب",
      description: `آیا می‌خواهید نمای نصب مدل «${m.code}» مجدداً تولید شود؟ این کار می‌تواند چند لحظه طول بکشد.`,
      confirmLabel: "بازتولید",
      cancelLabel: "انصراف",
      variant: "warning",
    });
    if (!confirmed) return;
    try {
      await regenerate(m);
      adminToasts.regenerated("نمای نصب", m.code);
    } catch {
      // act surfaces the failure inline and with an error toast.
    }
  };

  if (!rows) {
    return (
      <div className="mt-6 rounded-2xl border border-secondary/60 bg-card p-5">
        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-destructive">{error}</p>
            <button type="button" onClick={handleReload} className="btn-ghost-gold px-3 py-1.5 text-xs">تلاش دوباره</button>
          </div>
        ) : (
          <div className="flex justify-center py-5"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        )}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="mt-6 rounded-2xl border border-secondary/60 bg-card p-5">
        <span className="eyebrow mb-2 block">بازبینی نماهای تولیدشده</span>
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          هر نما از <strong>تصویر پارچهٔ همان مدل</strong> روی قالب سبز دسته ساخته می‌شود و اینجا
          با پارچهٔ اصلی مقایسه می‌شود؛ فقط نماهای تأییدشده
          به مشتری نشان داده می‌شوند؛ تصمیم نهایی با شماست.
        </p>
        <p className="text-xs text-muted-foreground">
          نمای در انتظار بازبینی وجود ندارد. نماهای تأییدشده برای مشتریان نمایش داده می‌شوند،
          ردشده‌ها مخفی می‌مانند و نماهای جدید پس از تولید اینجا در صف بازبینی ظاهر می‌شوند.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-secondary/60 bg-card p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="eyebrow">بازبینی نماهای تولیدشده</span>
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-body text-xs text-primary">
          {rows.length.toLocaleString("fa-IR")} نمای در انتظار بازبینی
        </span>
      </div>
      <p className="mb-4 text-xs leading-6 text-muted-foreground">
        نماهای در انتظار بازبینی را با پارچهٔ اصلی مقایسه کنید (تطابق طرح، رنگ، بافت و واقع‌گرایی).
        با <strong>تأیید</strong>، نما برای مشتریان نمایش داده می‌شود و از این لیست خارج می‌شود؛
        با <strong>رد</strong>، مخفی می‌ماند و آن هم از لیست خارج می‌شود.
      </p>
      {error && <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((m) => {
          const [label, cls] = BADGE[m.install_status as keyof typeof BADGE] || [
            "در انتظار بازبینی",
            "border-secondary text-muted-foreground",
          ];
          const installImage = m.install_image;
          const fabricImage = m.image;
          // Pending renders sit behind the backend auth guard (/uploads/
          // install-*.jpg requires admin), so the Next image optimizer —
          // which fetches server-side without the admin cookie — gets a
          // 404 for exactly the renders awaiting review. Load the install
          // thumb unoptimized (browser sends the cookie) and fall back to
          // the fabric photo only if the file itself is missing.
          const installFailed = Boolean(failedInstalls[m.id]);
          const thumbSrc = installFailed && fabricImage ? fabricImage : installImage;
          return (
            <div key={m.id} className="rounded-xl border border-secondary/60 bg-background p-2">
              <div className="flex w-full gap-2">
                {installImage ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPreview({
                        src: thumbSrc || installImage,
                        alt: `رندر ${m.code}`,
                        caption: `نمای تولیدشده · ${m.code}`,
                      })
                    }
                    className="relative w-2/3 cursor-zoom-in overflow-hidden rounded-lg"
                    title="بزرگ‌نمایی نمای تولیدشده"
                    aria-label={`بزرگ‌نمایی نمای تولیدشده ${m.code}`}
                  >
                    <OptimizedImage
                      key={installFailed ? "fabric-fallback" : "install"}
                      src={thumbSrc}
                      alt={m.code}
                      width={400}
                      height={300}
                      unoptimized={!installFailed}
                      onError={() => {
                        if (!installFailed && fabricImage) {
                          setFailedInstalls((prev) => ({ ...prev, [m.id]: true }));
                        }
                      }}
                      className="aspect-[4/3] w-full rounded-lg object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                    {busy === m.id ? (
                      <GeneratingImageFrame
                        generating
                        bare
                        label="در حال بازتولید نما"
                        className="absolute inset-0 z-10 bg-black/20 backdrop-blur-[1px]"
                      />
                    ) : null}
                  </button>
                ) : (
                  <div className="flex aspect-[4/3] w-2/3 items-center justify-center rounded-lg bg-secondary/20">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                )}
                {fabricImage && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreview({
                        src: fabricImage,
                        alt: "پارچهٔ اصلی",
                        caption: `پارچهٔ اصلی · ${m.code}`,
                      })
                    }
                    className="w-1/3 cursor-zoom-in self-start overflow-hidden rounded-lg"
                    title="بزرگ‌نمایی پارچهٔ اصلی"
                    aria-label={`بزرگ‌نمایی پارچهٔ اصلی ${m.code}`}
                  >
                    <OptimizedImage
                      src={fabricImage}
                      alt="پارچهٔ اصلی"
                      width={200}
                      height={200}
                      className="aspect-square w-full rounded-lg object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                  </button>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">{m.code}</span>
                <span className={`rounded-full border px-2 py-0.5 text-xs ${cls}`}>
                  {label}{m.install_score != null && ` · ${m.install_score}/10`}
                </span>
              </div>
              {m.install_review && (
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{m.install_review}</p>
              )}
              <div className="mt-2 flex gap-1.5">
                {busy === m.id ? (
                  <Loader2 className="mx-auto h-4 w-4 animate-spin text-primary" />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApprove(m)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-primary/50 py-1.5 text-xs text-primary"
                    >
                      <Check className="h-3 w-3" /> تأیید
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(m)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-secondary/70 py-1.5 text-xs text-muted-foreground"
                    >
                      <X className="h-3 w-3" /> رد
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegenerate(m)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-secondary/70 py-1.5 text-xs text-muted-foreground"
                    >
                      <RefreshCw className="h-3 w-3" /> ساخت دوباره
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompare(m)}
                      title="مقایسه در کنار هم"
                      aria-label={`مقایسهٔ ${m.code}`}
                      className="flex items-center justify-center rounded-lg border border-secondary/70 px-2 py-1.5 text-muted-foreground hover:border-primary hover:text-primary"
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {approveDialogState.open && approveDialogState.options && (
        <ConfirmationDialog
          open={approveDialogState.open}
          onOpenChange={handleApproveCancel}
          title={approveDialogState.options.title}
          description={approveDialogState.options.description}
          confirmLabel={approveDialogState.options.confirmLabel}
          cancelLabel={approveDialogState.options.cancelLabel}
          variant={approveDialogState.options.variant}
          onConfirm={handleApproveConfirm}
          onCancel={handleApproveCancel}
        />
      )}

      {rejectDialogState.open && rejectDialogState.options && (
        <ConfirmationDialog
          open={rejectDialogState.open}
          onOpenChange={handleRejectCancel}
          title={rejectDialogState.options.title}
          description={rejectDialogState.options.description}
          confirmLabel={rejectDialogState.options.confirmLabel}
          cancelLabel={rejectDialogState.options.cancelLabel}
          variant={rejectDialogState.options.variant}
          onConfirm={handleRejectConfirm}
          onCancel={handleRejectCancel}
        />
      )}

      {regenerateDialogState.open && regenerateDialogState.options && (
        <ConfirmationDialog
          open={regenerateDialogState.open}
          onOpenChange={handleRegenerateCancel}
          title={regenerateDialogState.options.title}
          description={regenerateDialogState.options.description}
          confirmLabel={regenerateDialogState.options.confirmLabel}
          cancelLabel={regenerateDialogState.options.cancelLabel}
          variant={regenerateDialogState.options.variant}
          onConfirm={handleRegenerateConfirm}
          onCancel={handleRegenerateCancel}
        />
      )}

      <ImageLightbox image={preview} onClose={() => setPreview(null)} />
      <RenderCompareDialog model={compare} onClose={() => setCompare(null)} />
    </div>
  );
}
