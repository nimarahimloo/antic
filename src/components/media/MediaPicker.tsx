"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Media, MediaListResponse } from "@/api";
import { api } from "@/api";
import { compressImage } from "@/lib/compressImage";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToast } from "@/lib/adminToast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Image as ImageIcon,
  Upload,
  Search,
  CheckCircle2,
  Circle,
  Check,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  Maximize2,
} from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildGenericMediaPrompt } from "@/lib/adminImagePrompts";

const PAGE_SIZE = 36;
const MAX_FILE_SIZE = 12 * 1024 * 1024;

interface MediaPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "single" | "multi";
  max?: number;
  onSelect: (media: Media | Media[]) => void;
  accept?: string;
  title?: string;
  initialTab?: "library" | "upload";
  aiContext?: {
    key: string;
    title: string;
    defaultPrompt: string;
    width?: number;
    height?: number;
    aspect?: "square" | "landscape" | "portrait";
  };
}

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

function mimeLabel(mime?: string | null): string {
  if (!mime) return "";
  return MIME_LABELS[mime] || mime.replace("image/", "").toUpperCase();
}

// Minimal UploadCloud icon inline
function UploadCloudIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="16 16 12 12 8 16" />
      <line x1="12" x2="12" y1="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 0 0 4 16.05" />
      <path d="M16 11.37A4 4 0 0 1 12.63 8 4 4 0 0 0 8.63 14 5 5 0 0 1 12 20a5 5 0 0 0 5-5v-2.63" />
    </svg>
  );
}

export function MediaPicker({
  open,
  onOpenChange,
  mode = "single",
  max,
  onSelect,
  accept,
  title = "انتخاب تصویر",
  initialTab = "library",
  aiContext,
}: MediaPickerProps) {
  const [tab, setTab] = useState<"library" | "upload">(initialTab);
  const [items, setItems] = useState<Media[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [mimeFilter, setMimeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedMedia, setSelectedMedia] = useState<Media[]>([]);
  const [previewMedia, setPreviewMedia] = useState<Media | null>(null);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const maxSelection = mode === "multi" ? (max ?? 10) : 1;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res: MediaListResponse = await api.media.list({
        limit: PAGE_SIZE,
        offset,
        search: debouncedSearch || undefined,
        mimeType: mimeFilter || undefined,
        sort_by: "-createdAt",
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [offset, debouncedSearch, mimeFilter]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setPreviewMedia(null);
    setError("");
    if (mode === "single") {
      setSelectedIds(new Set());
      setSelectedMedia([]);
    }
  }, [open, mode, initialTab]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  const isSelected = (id: string) => selectedIds.has(id);

  const toggleSelect = (media: Media) => {
    if (isSelected(media.id)) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(media.id);
        return next;
      });
      setSelectedMedia((prev) => prev.filter((m) => m.id !== media.id));
    } else {
      if (mode === "single") {
        setSelectedIds(new Set([media.id]));
        setSelectedMedia([media]);
      } else {
        if (selectedMedia.length >= maxSelection) {
          adminToast("error", "حداکثر انتخاب", `بیش از ${maxSelection} مورد قابل انتخاب نیست.`);
          return;
        }
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.add(media.id);
          return next;
        });
        setSelectedMedia((prev) => [...prev, media]);
      }
    }
  };

  // Single mode: one click chooses the image. Multi mode: toggle.
  const handleItemClick = (media: Media) => {
    if (mode === "single") {
      onSelect(media);
      onOpenChange(false);
      return;
    }
    toggleSelect(media);
  };

  const handleConfirm = useCallback(() => {
    if (selectedMedia.length === 0) {
      adminToast("error", "انتخاب نشده", "لطفاً حداقل یک تصویر انتخاب کنید.");
      return;
    }
    onSelect(mode === "single" ? selectedMedia[0] : selectedMedia);
    onOpenChange(false);
  }, [selectedMedia, mode, onSelect, onOpenChange]);

  const uploadFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.type?.startsWith("image/") && f.size <= MAX_FILE_SIZE);
    if (!valid.length) {
      adminToast("error", "فایل نامعتبر", "فقط تصویر تا ۱۲ مگابایت مجاز است.");
      return;
    }
    setUploading(true);
    setUploadProgress({ done: 0, total: valid.length });
    setError("");
    setDragOver(false);
    const uploaded: Media[] = [];
    try {
      for (let i = 0; i < valid.length; i += 1) {
        setUploadProgress({ done: i, total: valid.length });
        let toSend = valid[i];
        try {
          toSend = await compressImage(valid[i]);
        } catch {
          toSend = valid[i];
        }
        uploaded.push(await api.media.upload(toSend));
      }
      setUploadProgress({ done: valid.length, total: valid.length });
      adminToast(
        "create",
        "بارگذاری رسانه",
        uploaded.length > 1 ? `${uploaded.length} تصویر` : uploaded[0]?.originalName || "",
      );
      if (mode === "single") {
        if (uploaded[0]) {
          onSelect(uploaded[0]);
          onOpenChange(false);
        }
        return;
      }
      setSelectedMedia((prev) => {
        const merged = [...prev];
        for (const m of uploaded) {
          if (merged.length >= maxSelection) break;
          if (!merged.some((x) => x.id === m.id)) merged.push(m);
        }
        return merged;
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const m of uploaded) {
          if (next.size < maxSelection) next.add(m.id);
        }
        return next;
      });
      setTab("library");
      setSearch("");
      setMimeFilter("");
      setOffset(0);
    } catch (e) {
      const msg = apiErrorMessage(e);
      setError(msg);
      adminToast("error", "بارگذاری ناموفق", msg);
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const selectedCount = selectedMedia.length;
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const renderMediaItem = (media: Media) => {
    const sel = isSelected(media.id);
    const order = sel ? selectedMedia.findIndex((m) => m.id === media.id) + 1 : 0;
    return (
      <div
        key={media.id}
        role="button"
        tabIndex={0}
        aria-pressed={mode === "multi" ? sel : undefined}
        aria-label={`${sel ? "حذف از انتخاب" : "انتخاب"} ${media.originalName || media.filename}`}
        onClick={() => handleItemClick(media)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleItemClick(media);
          }
        }}
        className={`group relative aspect-square min-h-0 cursor-pointer overflow-hidden rounded-lg border text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          sel ? "border-primary ring-2 ring-primary" : "border-secondary/60 hover:border-primary"
        }`}
      >
        <OptimizedImage
          src={media.url}
          alt={media.originalName}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 33vw, 180px"
        />
        <span
          aria-hidden="true"
          className={`absolute start-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold shadow-sm ${
            sel ? "bg-primary text-primary-foreground" : "bg-black/50 text-white backdrop-blur"
          }`}
        >
          {sel ? (mode === "multi" ? order : <Check className="h-3 w-3" />) : <Circle className="h-2.5 w-2.5" />}
        </span>
        <span
          aria-hidden="true"
          className="absolute end-1.5 top-1.5 flex h-5 items-center rounded bg-black/55 px-1.5 font-body text-[10px] text-white backdrop-blur"
        >
          {media.width}×{media.height}
        </span>
        <button
          type="button"
          aria-label="پیش‌نمایش"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewMedia(media);
          }}
          className="absolute bottom-8 end-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-black/80 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pb-1 pt-4">
          <div className="truncate text-right font-body text-[11px] leading-4 text-white">
            {media.originalName || media.filename}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-none flex-col gap-1.5 overflow-hidden p-3 sm:h-auto sm:max-h-[90dvh] sm:max-w-[880px] sm:p-4">
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            {mode === "multi" ? "تصاویر را انتخاب کنید" : "یک تصویر انتخاب کنید"}
          </DialogDescription>
        </DialogHeader>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Tabs */}
          <div className="flex shrink-0 gap-1" role="group" aria-label="منبع تصویر">
            <button
              type="button"
              aria-pressed={tab === "library"}
              onClick={() => setTab("library")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-body text-xs font-bold transition-colors ${
                tab === "library"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> کتابخانه
            </button>
            <button
              type="button"
              aria-pressed={tab === "upload"}
              onClick={() => setTab("upload")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-body text-xs font-bold transition-colors ${
                tab === "upload"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" /> آپلود
            </button>
          </div>

          {/* Library Tab */}
          {tab === "library" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 py-1.5">
                <div className="relative min-w-44 flex-1">
                  <Search className="absolute end-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setOffset(0);
                    }}
                    placeholder="جستجو در کتابخانه…"
                    aria-label="جستجو در کتابخانه رسانه"
                    className="h-9 w-full min-w-0 rounded-lg border border-secondary/60 bg-background py-1 pe-8 ps-8 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary sm:text-sm [&::-webkit-search-cancel-button]:hidden"
                  />
                  {search ? (
                    <button
                      type="button"
                      aria-label="پاک کردن جستجو"
                      onClick={() => {
                        setSearch("");
                        setOffset(0);
                      }}
                      className="absolute start-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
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
                  className="h-9 w-32 shrink-0 rounded-lg border border-secondary/60 bg-background px-2 font-body text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="">همه فرمت‌ها</option>
                  {ALLOWED_MIMES.map((m) => (
                    <option key={m} value={m}>
                      {MIME_LABELS[m] || m}
                    </option>
                  ))}
                </select>
                {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /> : null}
              </div>

              <div
                className="min-h-0 flex-1 overflow-y-auto pe-0.5"
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || mode !== "multi" || selectedCount === 0) return;
                  const target = e.target as HTMLElement;
                  if (
                    target instanceof HTMLInputElement ||
                    target instanceof HTMLSelectElement ||
                    target instanceof HTMLTextAreaElement
                  )
                    return;
                  handleConfirm();
                }}
              >
                {error && !loading ? (
                  <div className="mb-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    {error}
                  </div>
                ) : null}
                {loading && !items.length ? (
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6" role="status">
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
                ) : !items.length && !loading && !error ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center">
                    <ImageIcon className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
                    <p className="font-body text-xs text-muted-foreground">تصویری پیدا نشد.</p>
                    {search.trim() ? (
                      <button
                        type="button"
                        onClick={() => {
                        setSearch("");
                        setOffset(0);
                      }}
                        className="btn-ghost-gold min-h-8 px-3 py-1 text-[11px]"
                      >
                        پاک کردن جستجو
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTab("upload")}
                        className="btn-gold min-h-8 px-3 py-1 text-[11px]"
                      >
                        بارگذاری تصویر
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6">
                    {items.map(renderMediaItem)}
                  </div>
                )}
              </div>

              {/* Pagination */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-secondary/60 py-1.5">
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
          )}

          {/* Upload Tab */}
          {tab === "upload" && (
            <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-4">
              <div className="mx-auto w-full max-w-sm space-y-2.5">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="بارگذاری تصویر از دستگاه"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const files = Array.from(e.dataTransfer.files);
                    if (files.length) void uploadFiles(files);
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    dragOver
                      ? "border-primary bg-primary/10"
                      : "border-secondary/60 bg-card/40 hover:border-primary/60"
                  }`}
                >
                  {uploading ? (
                    <Loader2 className="mb-1 h-8 w-8 animate-spin text-primary" aria-hidden="true" />
                  ) : (
                    <UploadCloudIcon className="mb-1 h-8 w-8 text-muted-foreground" />
                  )}
                  <p className="break-words font-display text-sm font-bold text-foreground">
                    {uploading
                      ? `در حال بارگذاری…${uploadProgress ? ` ${uploadProgress.done} از ${uploadProgress.total}` : ""}`
                      : "تصویر را بکشید یا کلیک کنید"}
                  </p>
                  <p className="font-body text-[11px] text-muted-foreground">حداکثر ۱۲ مگابایت</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={accept || "image/*"}
                  multiple
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    if (files.length) void uploadFiles(files);
                  }}
                  aria-label="بارگذاری تصویر از دستگاه"
                />
                {error ? (
                  <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    {error}
                  </div>
                ) : null}
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-2.5">
                  <AdminAIImageAssistant
                    contextKey={aiContext?.key || `media-picker:${title}`}
                    contextTitle={aiContext?.title || title}
                    defaultPrompt={aiContext?.defaultPrompt || buildGenericMediaPrompt()}
                    width={aiContext?.width || 1024}
                    height={aiContext?.height || 1024}
                    aspect={aiContext?.aspect || "square"}
                    disabled={uploading || (mode === "multi" && selectedCount >= maxSelection)}
                    onUse={(media) => {
                      if (offset === 0 && !debouncedSearch && !mimeFilter) {
                        setItems((previous) => [
                          media,
                          ...previous.filter((item) => item.id !== media.id),
                        ].slice(0, PAGE_SIZE));
                        setTotal((previous) => previous + 1);
                      } else {
                        setOffset(0);
                        setSearch("");
                        setMimeFilter("");
                      }
                      if (mode === "single") {
                        onSelect(media);
                      } else {
                        onSelect([...selectedMedia, media].slice(0, maxSelection));
                      }
                      onOpenChange(false);
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Full preview overlay */}
          {previewMedia ? (
            <div className="absolute inset-0 z-10 flex flex-col bg-black/90 p-3" onClick={() => setPreviewMedia(null)}>
              <div className="relative min-h-0 flex-1" onClick={(e) => e.stopPropagation()}>
                <OptimizedImage
                  src={previewMedia.url}
                  alt={previewMedia.originalName}
                  fill
                  className="object-contain"
                  sizes="90vw"
                />
              </div>
              <div className="flex items-center gap-2 pt-2" onClick={(e) => e.stopPropagation()}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-body text-xs text-white">
                    {previewMedia.originalName || previewMedia.filename}
                  </p>
                  <p className="font-body text-[10px] text-white/70">
                    {previewMedia.width}×{previewMedia.height} · {mimeLabel(previewMedia.mimeType)}
                    {previewMedia.size ? ` · ${Math.round(previewMedia.size / 1024)}KB` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (mode === "single") {
                      onSelect(previewMedia);
                      onOpenChange(false);
                    } else {
                      toggleSelect(previewMedia);
                    }
                  }}
                  className="btn-gold min-h-9 shrink-0 px-4 py-1.5 text-xs"
                >
                  {mode === "single"
                    ? "انتخاب این تصویر"
                    : isSelected(previewMedia.id)
                      ? "حذف از انتخاب"
                      : "انتخاب"}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMedia(null)}
                  className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-white/30 px-3 font-body text-xs text-white hover:bg-white/10"
                >
                  بستن
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <DialogFooter className="shrink-0 flex-row flex-wrap items-center gap-1.5 border-t border-secondary/60 bg-background px-0 py-2.5 sm:justify-between">
          <div className="flex min-w-0 items-center gap-1.5 font-body text-[11px] text-muted-foreground sm:me-auto">
            {selectedCount > 0 ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">
                  {mode === "multi"
                    ? `${selectedCount.toLocaleString("fa-IR")} از ${maxSelection.toLocaleString("fa-IR")} انتخاب شده`
                    : selectedMedia[0]?.originalName || selectedMedia[0]?.filename || ""}
                </span>
              </>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-ghost-gold min-h-9 px-4 py-1.5 text-xs"
            disabled={tab === "upload" && uploading}
          >
            انصراف
          </button>
          {mode === "multi" ? (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedCount === 0 || (tab === "upload" && uploading)}
              className="btn-gold min-h-9 px-4 py-1.5 text-xs"
            >
              {selectedCount === 0 ? "انتخاب نشده" : `تایید (${selectedCount.toLocaleString("fa-IR")})`}
            </button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
