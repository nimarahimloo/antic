"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Trash2, Image as ImageIcon, Search, ChevronRight, ChevronLeft, Plus } from "lucide-react";
import { api, type Media } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToast, adminToasts } from "@/lib/adminToast";
import { OptimizedImage } from "@/components/ui/image";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildGenericMediaPrompt } from "@/lib/adminImagePrompts";

const PAGE_SIZE = 24;

export default function AdminMediaLibraryPage() {
  const [items, setItems] = useState<Media[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [mimeFilter, setMimeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [updating, setUpdating] = useState<Record<string, boolean>>({});
  const [updateStatus, setUpdateStatus] = useState<Record<string, "saved" | "error">>({});
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  // Confirmation dialogs for delete/force delete
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  const ALLOWED_MIMES: string[] = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml",
    "image/bmp",
    "image/tiff",
    "image/vnd.microsoft.icon",
  ];

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const res = await api.media.list({
        limit: PAGE_SIZE,
        offset,
        search: debouncedSearch || undefined,
        mimeType: mimeFilter || undefined,
        sort_by: "-createdAt",
        signal,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      if (!signal?.aborted) setError(apiErrorMessage(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [offset, debouncedSearch, mimeFilter]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      await load(controller.signal);
    })();
    return () => controller.abort();
  }, [load]);

  const handleSave = (media: Media | Media[]) => {
    const list = Array.isArray(media) ? media : [media];
    if (list.length === 0) return;
    adminToasts.uploaded("انتخاب از کتابخانه", `${list.length} تصویر انتخاب شد`);
    setPickerOpen(false);
    // Refresh to reflect any newly uploaded media
    setOffset(0);
    setSearch("");
    setMimeFilter("");
    // The state changes above trigger one refresh through the effect.
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({
      title: "حذف رسانه",
      description: "این تصویر را حذف کنید؟ اگر در جای‌های دیگری استفاده شده باشد، حذف ممکن نیست (خطای ۴۰۹ دریافت خواهید کرد). برای حذف قوالی از دکمه «حذف قوالی» استفاده کنید.",
      confirmLabel: "حذف",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    setDeleting(id);
    try {
      await api.media.delete(id);
      adminToasts.deleted("رسانه", "");
      void load();
    } catch (e) {
      // 409 = in use
      const err = e as { status?: number; data?: { usages?: unknown[] }; message?: string };
      if (err.status === 409) {
        const usages = err.data?.usages || [];
        const list = Array.isArray(usages)
          ? usages
              .map((u: unknown) => {
                const ui = u as { entityType?: string; entityId?: string; fieldName?: string };
                return `${ui.entityType ?? ""}.${ui.fieldName ?? ""}`;
              })
              .join(", ")
          : String(err.message);
        setError(`نمی‌توان حذف کرد چون در جای‌های دیگری استفاده شده است: ${list}`);
      } else {
        setError(apiErrorMessage(e));
      }
    } finally {
      setDeleting(null);
    }
  };

  const handleForceDelete = async (id: string) => {
    const confirmed = await confirm({
      title: "حذف قوالی رسانه",
      description: "مطمئن هستید؟ این تصویر قوالی از همه جای‌های استفاده‌شده حذف می‌شود. این کار بازگشت‌پذیر نیست.",
      confirmLabel: "حذف قوالی",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    setDeleting(id);
    try {
      await api.media.delete(id, true);
      adminToasts.deleted("رسانه", "قوالی");
      void load();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setDeleting(null);
    }
  };

  const handleUpdate = async (media: Media, field: "alt" | "caption" | "title", value: string) => {
    setUpdating((previous) => ({ ...previous, [media.id]: true }));
    setUpdateStatus((previous) => {
      const next = { ...previous };
      delete next[media.id];
      return next;
    });
    try {
      await api.media.update(media.id, { [field]: value });
      setItems((prev) => prev.map((m) => (m.id === media.id ? { ...m, [field]: value } : m)));
      setUpdateStatus((previous) => ({ ...previous, [media.id]: "saved" }));
      adminToasts.updated("رسانه", media.originalName || media.filename);
    } catch (e) {
      setUpdateStatus((previous) => ({ ...previous, [media.id]: "error" }));
      adminToast("error", "به‌روزرسانی ناموفق", apiErrorMessage(e));
    } finally {
      setUpdating((previous) => ({ ...previous, [media.id]: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-black text-foreground">کتابخانه رسانه</h1>
          <p className="font-body text-xs text-muted-foreground">
            تمام تصاویر آپلود‌شده در اینجا ذخیره می‌شوند و قابل استفاده مجدد در تمامی بخش‌های سایت هستند.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-stretch gap-2 sm:w-auto sm:flex-nowrap">
          <AdminAIImageAssistant
            contextKey="admin:media-library:generic"
            contextTitle="تصویر عمومی کتابخانهٔ Media"
            defaultPrompt={buildGenericMediaPrompt()}
            onUse={() => {
              if (offset === 0) return load();
              setOffset(0);
            }}
          />
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="btn-gold flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-normal px-3 sm:flex-none"
          >
            <Plus className="h-4 w-4" /> افزودن جدید
          </button>
        </div>
      </div>

      {error && (
        <div className="break-words rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-[11px] text-destructive">
          {error}
        </div>
      )}

      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="relative min-w-0 w-full flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOffset(0);
            }}
            placeholder="جستجو بر اساس نام فایل، توضیحات…"
            className="min-h-11 w-full min-w-0 rounded-lg border border-secondary/60 bg-background px-3 py-2 pl-9 text-base text-foreground focus:border-primary focus:outline-none sm:text-sm"
          />
        </div>
        <select
          value={mimeFilter}
          onChange={(e) => {
            setMimeFilter(e.target.value);
            setOffset(0);
          }}
          className="min-h-11 w-full max-w-full rounded-lg border border-secondary/60 bg-background px-2 py-2 text-sm text-foreground focus:border-primary focus:outline-none sm:w-auto sm:max-w-[45%] sm:text-xs"
        >
          <option value="">همه فرمت‌ها</option>
          {ALLOWED_MIMES.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-secondary/60 bg-card overflow-hidden">
        {loading && (
          <div className="flex flex-col items-center justify-center p-8 sm:p-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
            <p className="font-body text-xs text-muted-foreground">در حال بارگذاری…</p>
          </div>
        )}
        {!loading && items.length === 0 && (
          <div className="flex flex-col items-center justify-center p-8 text-center sm:p-16">
            <ImageIcon className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="font-body text-xs text-muted-foreground">
              رسانه‌ای یافت نشد. تصویر جدید اضافه کنید.
            </p>
          </div>
        )}
        {!loading && items.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 p-2">
            {items.map((media) => (
              <div key={media.id} className="overflow-hidden rounded-xl border border-secondary/60 bg-background/40 group">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <OptimizedImage
                    src={media.url}
                    alt={media.originalName}
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  />
                  <div className="absolute top-2 right-2 flex h-5 items-center rounded bg-black/60 px-1.5 text-[11px] text-white backdrop-blur">
                    {media.width}×{media.height}
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-white">
                      <div className="truncate">{media.originalName || media.filename}</div>
                      <span className="shrink-0">{Math.round((media.size || 0) / 1024)}KB</span>
                    </div>
                  </div>
                </div>
                <div className="p-3">
                  <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        defaultValue={media.alt || ""}
                        onBlur={(e) => {
                          const value = e.currentTarget.value;
                          if (value !== (media.alt || "") && !updating[media.id]) void handleUpdate(media, "alt", value);
                        }}
                        placeholder="متن جایگزین (alt)"
                        className="min-h-11 w-full rounded border border-secondary/60 bg-background px-2 py-2 text-base text-foreground focus:border-primary focus:outline-none disabled:opacity-60 sm:text-xs"
                        disabled={Boolean(updating[media.id])}
                        aria-busy={Boolean(updating[media.id])}
                      />
                      {updating[media.id] ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground" role="status">
                          <Loader2 className="h-3 w-3 animate-spin" /> در حال ذخیره…
                        </span>
                      ) : updateStatus[media.id] === "saved" ? (
                        <span className="mt-1 text-[11px] text-emerald-600" role="status">ذخیره شد</span>
                      ) : updateStatus[media.id] === "error" ? (
                        <span className="mt-1 text-[11px] text-destructive" role="status">ذخیره ناموفق بود</span>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => handleDelete(media.id)}
                        disabled={deleting === media.id}
                        className="flex h-11 w-11 items-center justify-center rounded border border-destructive/20 text-[11px] text-destructive hover:bg-destructive/5 disabled:opacity-40"
                        aria-label="حذف"
                      >
                        {deleting === media.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </button>
                      {(media.usageCount ?? 0) > 0 ? (
                        <button
                          type="button"
                          onClick={() => handleForceDelete(media.id)}
                          className="flex h-11 w-11 items-center justify-center rounded border border-accent/20 text-[11px] text-accent hover:bg-accent/5"
                          aria-label="حذف قوالی"
                          title="این رسانه در جای‌های دیگری استفاده شده است"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-[11px] text-muted-foreground">
                     {media.usageCount ?? 0} استفاده
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col items-stretch justify-between gap-2 border-t border-secondary/60 bg-background/50 px-3 py-2 sm:flex-row sm:items-center sm:px-4 sm:py-3">
          <div className="font-body text-xs text-muted-foreground">
            نمایش {offset + 1}–{Math.min(offset + items.length, total)} از {total}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="صفحه قبلی"
              onClick={() => setOffset((p) => Math.max(0, p - PAGE_SIZE))}
              disabled={offset === 0 || loading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-secondary/60 text-xs text-foreground hover:bg-secondary/50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="صفحه بعدی"
              onClick={() => setOffset((p) => p + PAGE_SIZE)}
              disabled={offset + items.length >= total || loading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-secondary/60 text-xs text-foreground hover:bg-secondary/50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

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

      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        mode="multi"
        onSelect={handleSave}
        title="انتخاب تصویر از کتابخانه رسانه"
        aiContext={{ key: "admin:media-library:generic", title: "تصویر عمومی کتابخانهٔ Media", defaultPrompt: buildGenericMediaPrompt() }}
      />
    </div>
  );
}
