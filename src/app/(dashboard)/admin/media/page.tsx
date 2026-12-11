"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Trash2, Image as ImageIcon, Search, ChevronRight, ChevronLeft, Plus, X } from "lucide-react";
import { api, type Media } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { OptimizedImage } from "@/components/ui/image";
import { MediaPicker } from "@/components/media/MediaPicker";
import { RecordPreviewDialog } from "@/components/admin/RecordPreviewDialog";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildGenericMediaPrompt } from "@/lib/adminImagePrompts";

const PAGE_SIZE = 36;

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

const MIME_LABELS: Record<string, string> = {
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "image/gif": "GIF",
  "image/svg+xml": "SVG",
  "image/bmp": "BMP",
  "image/tiff": "TIFF",
  "image/vnd.microsoft.icon": "ICO",
};

const previewInputCls =
  "h-8 w-full min-w-0 rounded-md border border-secondary/60 bg-background px-2 font-body text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary";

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
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<Media | null>(null);

  // Confirmation dialogs for delete/force delete
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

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
      description: "این تصویر حذف شود؟ اگر در جای دیگری استفاده شده باشد حذف انجام نمی‌شود.",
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
        setError(`نمی‌توان حذف کرد چون در جای دیگری استفاده شده است: ${list}`);
      } else {
        setError(apiErrorMessage(e));
      }
    } finally {
      setDeleting(null);
    }
  };

  const handleForceDelete = async (id: string) => {
    const confirmed = await confirm({
      title: "حذف قوی رسانه",
      description: "مطمئن هستید؟ این تصویر از همه جای‌های استفاده‌شده حذف می‌شود. این کار بازگشت‌پذیر نیست.",
      confirmLabel: "حذف قوی",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    setDeleting(id);
    try {
      await api.media.delete(id, true);
      adminToasts.deleted("رسانه", "قوی");
      void load();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setDeleting(null);
    }
  };

  const handleUpdate = async (media: Media, field: "alt" | "caption" | "title", value: string) => {
    setUpdating((previous) => ({ ...previous, [media.id]: true }));
    try {
      await api.media.update(media.id, { [field]: value });
      setItems((prev) => prev.map((m) => (m.id === media.id ? { ...m, [field]: value } : m)));
      adminToasts.updated("رسانه", media.originalName || media.filename);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setUpdating((previous) => ({ ...previous, [media.id]: false }));
    }
  };

  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const previewFieldInput = (
    media: Media,
    field: "alt" | "caption" | "title",
    placeholder: string,
  ) => (
    <input
      key={`${media.id}-${field}`}
      type="text"
      defaultValue={media[field] || ""}
      onBlur={(e) => {
        const value = e.currentTarget.value;
        if (value !== (media[field] || "") && !updating[media.id]) void handleUpdate(media, field, value);
      }}
      placeholder={placeholder}
      disabled={Boolean(updating[media.id])}
      aria-busy={Boolean(updating[media.id])}
      className={previewInputCls}
    />
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-black text-foreground">کتابخانه رسانه</h1>
        <div className="flex items-center gap-1.5">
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
            className="btn-gold inline-flex min-h-9 items-center gap-1.5 px-3.5 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> افزودن تصویر
          </button>
        </div>
      </div>

      {error && (
        <div className="break-words rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative min-w-44 flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOffset(0);
            }}
            placeholder="جستجو در نام فایل…"
            aria-label="جستجو در کتابخانه رسانه"
            className="h-9 w-full min-w-0 rounded-lg border border-secondary/60 bg-background py-1 pl-8 pr-8 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {search ? (
            <button
              type="button"
              aria-label="پاک کردن جستجو"
              onClick={() => {
                setSearch("");
                setOffset(0);
              }}
              className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <select
          value={mimeFilter}
          onChange={(e) => {
            setMimeFilter(e.target.value);
            setOffset(0);
          }}
          aria-label="فیلتر فرمت تصویر"
          className="h-9 w-full rounded-lg border border-secondary/60 bg-background px-2 font-body text-xs text-foreground outline-none focus:border-primary sm:w-40"
        >
          <option value="">همه فرمت‌ها</option>
          {ALLOWED_MIMES.map((m) => (
            <option key={m} value={m}>
              {MIME_LABELS[m] || m}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-secondary/60 bg-card">
        {loading ? (
          <div className="grid grid-cols-3 gap-1.5 p-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6" role="status">
            <span className="sr-only">در حال بارگذاری…</span>
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="aspect-square animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none"
                style={{ animationDelay: `${i * 80}ms` }}
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-8 text-center sm:p-12">
            <ImageIcon className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
            <p className="font-body text-xs text-muted-foreground">رسانه‌ای یافت نشد.</p>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="btn-gold min-h-8 px-3 py-1 text-[11px]"
            >
              بارگذاری تصویر
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 p-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6">
            {items.map((media) => (
              <div
                key={media.id}
                tabIndex={0}
                onClick={() => setPreviewMedia(media)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPreviewMedia(media);
                  }
                }}
                className="group relative cursor-pointer overflow-hidden rounded-lg border border-secondary/60 bg-background/40 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="relative aspect-square overflow-hidden">
                  <OptimizedImage
                    src={media.url}
                    alt={media.originalName}
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 16vw"
                  />
                  <span className="absolute end-1.5 top-1.5 flex h-5 items-center rounded bg-black/55 px-1.5 font-body text-[10px] text-white backdrop-blur">
                    {media.width}×{media.height}
                  </span>
                  <div className="absolute start-1.5 top-1.5 flex gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(media.id);
                      }}
                      disabled={deleting === media.id}
                      aria-label="حذف"
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur transition-colors hover:bg-destructive disabled:opacity-40"
                    >
                      {deleting === media.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {(media.usageCount ?? 0) > 0 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleForceDelete(media.id);
                        }}
                        aria-label="حذف قوی"
                        title="حذف قوی: در جای‌های دیگری استفاده شده"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur transition-colors hover:bg-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pb-1 pt-4">
                    <div className="flex items-center justify-between gap-2 font-body text-[11px] leading-4 text-white">
                      <div className="truncate">{media.originalName || media.filename}</div>
                      <span className="shrink-0">{Math.round((media.size || 0) / 1024)}KB</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-secondary/60 bg-background/50 px-3 py-1.5">
          <span className="font-body text-[11px] text-muted-foreground">
            {total ? `${offset + 1}–${Math.min(offset + items.length, total)} از ${total}` : ""}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="صفحه قبلی"
              onClick={() => setOffset((p) => Math.max(0, p - PAGE_SIZE))}
              disabled={offset === 0 || loading}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-secondary/60 text-foreground hover:bg-secondary/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <span className="font-body text-[11px] text-muted-foreground">
              صفحه {page} از {totalPages}
            </span>
            <button
              type="button"
              aria-label="صفحه بعدی"
              onClick={() => setOffset((p) => p + PAGE_SIZE)}
              disabled={offset + items.length >= total || loading}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-secondary/60 text-foreground hover:bg-secondary/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {previewMedia ? (
        <RecordPreviewDialog
          open={Boolean(previewMedia)}
          onOpenChange={(open) => {
            if (!open) setPreviewMedia(null);
          }}
          title={previewMedia.originalName || previewMedia.filename}
          imageUrl={previewMedia.url}
          items={[
            { label: "عنوان", value: previewFieldInput(previewMedia, "title", "عنوان تصویر"), wide: true },
            { label: "متن جایگزین", value: previewFieldInput(previewMedia, "alt", "متن جایگزین (alt)"), wide: true },
            { label: "توضیح", value: previewFieldInput(previewMedia, "caption", "توضیح کوتاه"), wide: true },
            {
              label: "نام فایل",
              value: (
                <span dir="ltr" className="break-all">
                  {previewMedia.filename}
                </span>
              ),
              wide: true,
            },
            { label: "ابعاد", value: `${previewMedia.width ?? "—"}×${previewMedia.height ?? "—"}` },
            { label: "فرمت", value: MIME_LABELS[previewMedia.mimeType] || previewMedia.mimeType },
            { label: "حجم", value: `${Math.round((previewMedia.size || 0) / 1024)} KB` },
            { label: "دفعات استفاده", value: `${previewMedia.usageCount ?? 0}` },
            {
              label: "تاریخ بارگذاری",
              value: previewMedia.createdAt
                ? new Date(previewMedia.createdAt).toLocaleDateString("fa-IR")
                : "—",
            },
            {
              label: "آدرس",
              value: (
                <span dir="ltr" className="break-all text-[11px]">
                  {previewMedia.url}
                </span>
              ),
              wide: true,
            },
          ]}
          onDelete={() => {
            const media = previewMedia;
            setPreviewMedia(null);
            void ((media.usageCount ?? 0) > 0 ? handleForceDelete(media.id) : handleDelete(media.id));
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

      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        mode="multi"
        initialTab="upload"
        onSelect={handleSave}
        title="انتخاب تصویر از کتابخانه رسانه"
        aiContext={{ key: "admin:media-library:generic", title: "تصویر عمومی کتابخانهٔ Media", defaultPrompt: buildGenericMediaPrompt() }}
      />
    </div>
  );
}
