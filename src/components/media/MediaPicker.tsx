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
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildGenericMediaPrompt } from "@/lib/adminImagePrompts";

const PAGE_SIZE = 24;
const MAX_FILE_SIZE = 12 * 1024 * 1024;

interface MediaPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "single" | "multi";
  max?: number;
  onSelect: (media: Media | Media[]) => void;
  accept?: string;
  title?: string;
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

function mimeAcceptLabel(accept: string | undefined): string {
  if (!accept) return "همه تصاویر";
  return accept.split(",").map((a) => a.trim()).join("، ");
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
  aiContext,
}: MediaPickerProps) {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [items, setItems] = useState<Media[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [mimeFilter, setMimeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedMedia, setSelectedMedia] = useState<Media[]>([]);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const maxSelection = mode === "multi" ? (max ?? 10) : 1;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res: MediaListResponse = await api.media.list({
        limit: PAGE_SIZE,
        offset,
        search: search.trim() || undefined,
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
  }, [offset, search, mimeFilter]);

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, [load]);

  useEffect(() => {
    if (mode === "single") {
      (async () => {
        setSelectedIds(new Set());
        setSelectedMedia([]);
      })();
    }
  }, [open, mode]);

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

  const handleConfirm = useCallback(() => {
    if (selectedMedia.length === 0) {
      adminToast("error", "انتخاب نشده", "لطفاً حداقل یک تصویر انتخاب کنید.");
      return;
    }
    onSelect(mode === "single" ? selectedMedia[0] : selectedMedia);
    onOpenChange(false);
  }, [selectedMedia, mode, onSelect, onOpenChange]);

  const handleUpload = async (file: File) => {
    if (!file.type?.startsWith("image/")) {
      adminToast("error", "نوع فایل نامعتبر", "فقط فایل تصویری مجاز است.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      adminToast("error", "حجم فایل زیاد است", "حداکثر حجم تصویر ۱۲ مگابایت است.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const compressed = await compressImage(file);
      const media = await api.media.upload(compressed);
      adminToast("create", "بارگذاری رسانه", media.originalName);
      setTab("library");
      setOffset(0);
      setSearch("");
      setMimeFilter("");
      await load();
      setSelectedIds(new Set([media.id]));
      setSelectedMedia([media]);
    } catch (e) {
      const msg = apiErrorMessage(e);
      setError(msg);
      adminToast("error", "بارگذاری ناموفق", msg);
    } finally {
      setUploading(false);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    e.target.value = "";
    if (f) void handleUpload(f);
  };

  const selectedCount = selectedMedia.length;

  const renderMediaItem = (media: Media) => {
    const sel = isSelected(media.id);
    return (
      <button
        key={media.id}
        type="button"
        aria-pressed={sel}
        aria-label={`${sel ? "حذف از انتخاب" : "انتخاب"} ${media.originalName || media.filename}`}
        onClick={() => toggleSelect(media)}
        className={`group relative aspect-[4/3] min-h-0 cursor-pointer overflow-hidden rounded-xl border text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
          sel ? "border-primary" : "border-secondary/60 hover:border-primary"
        }`}
      >
        <OptimizedImage
          src={media.url}
          alt={media.originalName}
          fill
          className="object-cover aspect-[4/3]"
          sizes="160px"
        />
        <div
          className={`absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${
            sel ? "opacity-100" : "opacity-0 [@media(hover:none)]:opacity-100"
          }`}
        >
          {mode === "single" ? (
            <Circle className="h-6 w-6" />
          ) : (
            <div
              className={`flex items-center justify-center h-6 w-6 rounded-full border-2 ${
                sel ? "bg-primary border-primary text-primary-foreground" : "bg-white border-white/60"
              }`}
            >
              {sel ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-2.5 w-2.5" />}
            </div>
          )}
        </div>
        <span
          aria-hidden="true"
          className={`absolute top-2 start-2 flex h-6 w-6 items-center justify-center rounded-full border text-xs shadow-sm backdrop-blur ${
            sel ? "border-primary bg-primary text-primary-foreground" : "border-white/70 bg-black/45 text-white"
          }`}
        >
          {sel ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-2.5 w-2.5" />}
        </span>
        <div className="absolute top-2 end-2 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 backdrop-blur text-xs text-white">
          {media.width}×{media.height}
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
          <div className="flex items-center justify-between">
            <div className="truncate font-body text-xs text-white">
              {media.originalName || media.filename}
            </div>
            {sel && (
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[11px]">
                {mode === "multi" ? selectedMedia.findIndex((m) => m.id === media.id) + 1 : "1"}
              </div>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-none flex-col gap-2 overflow-hidden p-3 sm:h-auto sm:max-h-[90dvh] sm:max-w-[720px] sm:p-6">
        <DialogHeader className="shrink-0">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {mode === "multi"
              ? `تاکنون ${selectedCount} از ${maxSelection} تصویر انتخاب شده است`
              : "یک تصویر را از کتابخانه انتخاب کنید یا تصویر جدید بارگذاری کنید."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Tabs */}
          <div className="flex shrink-0 border-b border-secondary/60" role="group" aria-label="منبع تصویر">
            <button
              type="button"
              aria-pressed={tab === "library"}
              onClick={() => setTab("library")}
              className={`flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2 px-2 py-3 text-center text-xs font-medium leading-tight transition-colors border-b-2 sm:px-4 ${
                tab === "library" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-muted-foreground"
              }`}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" /> کتابخانه رسانه
            </button>
            <button
              type="button"
              aria-pressed={tab === "upload"}
              onClick={() => setTab("upload")}
              className={`flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2 px-2 py-3 text-center text-xs font-medium leading-tight transition-colors border-b-2 sm:px-4 ${
                tab === "upload" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-muted-foreground"
              }`}
            >
              <Upload className="h-4 w-4" /> آپلود از دستگاه ({mimeAcceptLabel(accept)})
            </button>
          </div>

          {/* Library Tab */}
          {tab === "library" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="flex shrink-0 flex-col items-stretch gap-2 border-b border-secondary/60 bg-background/30 px-3 py-2 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3">
                <div className="relative min-w-0 w-full flex-1">
                  <Search className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setOffset(0);
                      setSelectedIds(new Set());
                      setSelectedMedia([]);
                    }}
                    placeholder="جستجو در کتابخانه…"
                    aria-label="جستجو در کتابخانه رسانه"
                    className="min-h-11 w-full min-w-0 rounded-lg border border-secondary/60 bg-background px-3 py-2 pe-9 text-base text-foreground transition-colors focus:border-primary focus:outline-none sm:text-sm"
                  />
                </div>
                <select
                  value={mimeFilter}
                  onChange={(e) => {
                    setMimeFilter(e.target.value);
                    setOffset(0);
                    setSelectedIds(new Set());
                    setSelectedMedia([]);
                  }}
                  aria-label="فیلتر فرمت تصویر"
                  className="min-h-11 w-full max-w-full rounded-lg border border-secondary/60 bg-background px-2 py-2 text-sm text-foreground focus:border-primary focus:outline-none sm:w-auto sm:max-w-[45%] sm:text-xs"
                >
                  <option value="">همه فرمت‌ها</option>
                  {ALLOWED_MIMES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                {loading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                {error && (
                  <div className="mb-4 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-[11px] text-destructive">
                    {error}
                  </div>
                )}
                {!items.length && !loading && !error ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <ImageIcon className="h-10 w-10 text-muted-foreground/40 mb-3" />
                    <p className="font-body text-xs text-muted-foreground">
                      تصویر یافت نشد.{search.trim() ? " تلاش کنید با کلمات کلیدی دیگری جستجو کنید." : " کتابخانه خالی است. از برگه آپلود تصویر جدید اضافه کنید."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                    {items.map(renderMediaItem)}
                  </div>
                )}
              </div>

              {/* Pagination */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-secondary/60 bg-background/50 px-3 py-2 sm:px-4 sm:py-3">
                <div className="font-body text-xs text-muted-foreground">
                  نمایش {offset + 1}–{Math.min(offset + items.length, total)} از {total}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="صفحه قبلی"
                    onClick={() => setOffset((p) => Math.max(0, p - PAGE_SIZE))}
                    disabled={offset === 0 || loading}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-secondary/60 text-xs text-foreground hover:bg-secondary/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="صفحه بعدی"
                    onClick={() => setOffset((p) => p + PAGE_SIZE)}
                    disabled={offset + items.length >= total || loading}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-secondary/60 text-xs text-foreground hover:bg-secondary/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Upload Tab */}
          {tab === "upload" && (
            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-8">
              <div className="mx-auto w-full max-w-sm">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full cursor-pointer rounded-2xl border-2 border-dashed border-secondary/60 bg-card/40 p-5 text-center transition-colors hover:border-primary/60 disabled:cursor-wait disabled:opacity-60 sm:p-10"
                >
                  {uploading ? (
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary mb-3" />
                  ) : (
                    <UploadCloudIcon className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
                  )}
                  <p className="mb-1 break-words font-display text-sm font-bold text-foreground">
                    {uploading ? "در حال بارگذاری…" : "تصویر را اینجا بکشید یا کلیک کنید"}
                  </p>
                  <p className="mb-4 break-words font-body text-[11px] text-muted-foreground">
                    فرمت‌ها: {mimeAcceptLabel(accept)} — حداکثر ۱۲ مگابایت
                  </p>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={accept || "image/*"}
                  className="hidden"
                  disabled={uploading}
                  onChange={onFileChange}
                  aria-label="بارگذاری تصویر از دستگاه"
                />
                {error && (
                  <div className="mt-4 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-[11px] text-destructive">
                    {error}
                  </div>
                )}
                <div className="mt-5 rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <p className="mb-2 text-[11px] font-semibold text-foreground">یا تصویر مناسب این بخش را بسازید</p>
                  <AdminAIImageAssistant
                    contextKey={aiContext?.key || `media-picker:${title}`}
                    contextTitle={aiContext?.title || title}
                    defaultPrompt={aiContext?.defaultPrompt || buildGenericMediaPrompt()}
                    width={aiContext?.width || 1024}
                    height={aiContext?.height || 1024}
                    aspect={aiContext?.aspect || "square"}
                    disabled={uploading || (mode === "multi" && selectedCount >= maxSelection)}
                    onUse={(media) => {
                      if (offset === 0 && !search.trim() && !mimeFilter) {
                        setItems((previous) => [media, ...previous.filter((item) => item.id !== media.id)].slice(0, PAGE_SIZE));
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
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-secondary/60 bg-background px-0 py-3 sm:flex-row sm:items-center sm:justify-between">
          {tab === "library" && selectedCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 font-body text-xs text-primary sm:ms-auto">
              <CheckCircle2 className="h-4 w-4" /> {selectedCount} تصویر انتخاب شده
            </div>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn-ghost-gold min-h-11 w-full whitespace-normal px-3 sm:w-auto"
            disabled={tab === "upload" && uploading}
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={selectedCount === 0 || (tab === "upload" && uploading)}
            className="btn-gold min-h-11 w-full whitespace-normal px-3 sm:w-auto"
          >
            {selectedCount === 0 ? "انتخاب نشده" : mode === "multi" ? "تایید انتخاب" : "انتخاب تصویر"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
