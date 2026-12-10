"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Search, X } from "lucide-react";
import { renderApi, type RenderFabric } from "@/api/render";
import { apiErrorMessage } from "@/lib/apiError";
import { useCurtainCategories, allCategorySelectOptions } from "@/hooks/useCurtainCategories";
import { OptimizedImage } from "@/components/ui/image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 24;
const MAX_SELECTION = 500;

const STATUS_OPTIONS = [
  { value: "all", label: "همه وضعیت‌ها" },
  { value: "missing_render", label: "بدون نمای نصب" },
  { value: "has_render", label: "دارای نمای نصب" },
  { value: "pending", label: "در انتظار بازبینی" },
  { value: "approved", label: "تأییدشده" },
  { value: "rejected", label: "ردشده" },
];

const controlCls =
  "min-h-11 w-full min-w-0 rounded-xl border border-secondary bg-background px-3 py-2 font-body text-sm text-foreground outline-none transition-colors focus:border-primary";

function faNumber(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString("fa-IR") : "۰";
}

function statusMeta(item: RenderFabric): [string, string] {
  if (!item.install_image) {
    return ["بدون نما", "border-secondary/70 text-muted-foreground"];
  }
  if (item.install_status === "approved") {
    return ["تأییدشده", "border-primary/50 text-primary"];
  }
  if (item.install_status === "rejected") {
    return ["ردشده", "border-destructive/50 text-destructive"];
  }
  return ["در انتظار", "border-amber-500/50 text-amber-600 dark:text-amber-400"];
}

interface FabricPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected: RenderFabric[];
  onConfirm: (items: RenderFabric[]) => void;
  max?: number;
  title?: string;
}

/**
 * Searchable, server-paginated fabric picker. Designed for catalogs with
 * thousands of fabrics: only one page of thumbnails is loaded at a time and
 * search/filtering happens in PostgreSQL, not in the browser.
 */
export function FabricPicker({
  open,
  onOpenChange,
  selected,
  onConfirm,
  max = MAX_SELECTION,
  title = "انتخاب پارچه برای تولید نما",
}: FabricPickerProps) {
  const { categories } = useCurtainCategories();
  const categoryOptions = allCategorySelectOptions(categories);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<RenderFabric[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedMap, setSelectedMap] = useState<Map<string, RenderFabric>>(new Map());

  const initialSelectedRef = useRef(selected);
  useEffect(() => {
    initialSelectedRef.current = selected;
  }, [selected]);

  // Reset transient UI when the dialog opens; keep the caller's selection.
  useEffect(() => {
    if (!open) return;
    setSelectedMap(new Map(initialSelectedRef.current.map((item) => [item.id, item])));
    setSearchInput("");
    setSearch("");
    setCategory("");
    setStatus("all");
    setPage(0);
    setError("");
  }, [open]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const controller = new AbortController();
    // Fetch lifecycle: loading is derived from the pending request below.
    setLoading(true); // eslint-disable-line react-hooks/set-state-in-effect
    setError("");
    renderApi
      .fabrics({
        search,
        category_slug: category,
        status,
        limit: PAGE_SIZE,
        skip: page * PAGE_SIZE,
        signal: controller.signal,
      })
      .then((result) => {
        if (!alive) return;
        const data = result as { items?: RenderFabric[]; total?: number } | null;
        setItems(Array.isArray(data?.items) ? data.items : []);
        setTotal(Number(data?.total) || 0);
      })
      .catch((err) => {
        if (!alive || controller.signal.aborted) return;
        setItems([]);
        setTotal(0);
        setError(apiErrorMessage(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [open, search, category, status, page]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const allPageSelected = items.length > 0 && items.every((item) => selectedMap.has(item.id));

  function toggle(item: RenderFabric) {
    setError("");
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else if (next.size >= max) {
        setError(`حداکثر ${faNumber(max)} پارچه را می‌توانید در یک صف انتخاب کنید.`);
        return prev;
      } else {
        next.set(item.id, item);
      }
      return next;
    });
  }

  function togglePage() {
    setError("");
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (allPageSelected) {
        for (const item of items) next.delete(item.id);
        return next;
      }
      for (const item of items) {
        if (next.size >= max) break;
        next.set(item.id, item);
      }
      return next;
    });
  }

  const selectedItems = [...selectedMap.values()];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-5xl flex-col gap-0 overflow-hidden border-secondary/60 bg-background p-0"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-secondary/60 px-4 py-3">
          <div className="min-w-0">
            <DialogTitle className="font-display text-base font-black text-foreground">
              {title}
            </DialogTitle>
            <DialogDescription className="mt-1 font-body text-xs leading-5 text-muted-foreground">
              جستجو و فیلترها روی همهٔ پارچه‌های کاتالوگ اعمال می‌شود؛ فقط یک صفحه در هر بار بارگذاری می‌شود.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="بستن انتخابگر پارچه"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="shrink-0 space-y-2 border-b border-secondary/60 px-4 py-3">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <label className="relative block">
              <span className="sr-only">جستجوی پارچه</span>
              <Search
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="کد، نام، رنگ، جنس یا بافت پارچه…"
                className={cn(controlCls, "pr-9")}
              />
            </label>
            <label>
              <span className="sr-only">دسته</span>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(0);
                }}
                className={controlCls}
              >
                <option value="">همهٔ دسته‌ها</option>
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">وضعیت نمای نصب</span>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
                className={controlCls}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-body text-xs text-muted-foreground">
            <span role="status" aria-live="polite">
              {loading ? "در حال بارگذاری…" : `${faNumber(total)} پارچه با این فیلترها`}
            </span>
            <button
              type="button"
              onClick={togglePage}
              disabled={loading || items.length === 0}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-secondary/70 px-2.5 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
              {allPageSelected ? "برداشتن انتخاب این صفحه" : "انتخاب همهٔ این صفحه"}
            </button>
          </div>
          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-2 py-1.5 text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex justify-center py-16" role="status" aria-label="در حال بارگذاری پارچه‌ها">
              <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
            </div>
          ) : items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-secondary/70 p-8 text-center font-body text-sm text-muted-foreground">
              پارچه‌ای با این جستجو یا فیلتر پیدا نشد.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((item, index) => {
                const checked = selectedMap.has(item.id);
                const [badgeLabel, badgeCls] = statusMeta(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggle(item)}
                    aria-pressed={checked}
                    aria-label={`${checked ? "برداشتن" : "انتخاب"} پارچهٔ ${item.code}`}
                    className={cn(
                      "group relative min-w-0 overflow-hidden rounded-xl border bg-background text-right transition-colors",
                      checked
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-secondary/60 hover:border-primary/60",
                    )}
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden bg-secondary/20">
                      <OptimizedImage
                        src={item.image || undefined}
                        alt={`پارچه ${item.code}`}
                        fill
                        priority={index < 8}
                        sizes="(max-width: 640px) 45vw, 220px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span
                        className={cn(
                          "absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border shadow-sm",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-white/70 bg-background/85 text-transparent",
                        )}
                        aria-hidden
                      >
                        <Check className="h-4 w-4" />
                      </span>
                    </span>
                    <span className="block min-w-0 p-2">
                      <span className="block truncate font-body text-xs font-bold text-foreground" dir="ltr">
                        {item.code}
                      </span>
                      <span className="mt-0.5 block truncate font-body text-xs text-muted-foreground">
                        {item.name}
                      </span>
                      <span className="mt-1 flex min-w-0 items-center justify-between gap-1">
                        <span className="min-w-0 truncate font-body text-[10px] text-muted-foreground" dir="ltr">
                          {item.category_slug || "—"}
                        </span>
                        <span className={cn("shrink-0 rounded-full border px-1.5 py-0.5 font-body text-[10px]", badgeCls)}>
                          {badgeLabel}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!loading && total > PAGE_SIZE ? (
            <div className="mt-3 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="min-h-10 rounded-lg border border-secondary/70 px-3 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary disabled:opacity-40"
              >
                قبلی
              </button>
              <span className="font-body text-xs text-muted-foreground">
                صفحهٔ {faNumber(page + 1)} از {faNumber(pageCount)}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                disabled={page + 1 >= pageCount}
                className="min-h-10 rounded-lg border border-secondary/70 px-3 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary disabled:opacity-40"
              >
                بعدی
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-secondary/60 bg-card/40 px-4 py-3">
          <div className="min-w-0" role="status" aria-live="polite">
            <p className="font-body text-xs font-bold text-foreground">
              {selectedItems.length > 0
                ? `${faNumber(selectedItems.length)} پارچه انتخاب شده`
                : "هنوز پارچه‌ای انتخاب نشده"}
            </p>
            {selectedItems.length > 0 ? (
              <p className="mt-0.5 max-w-md truncate font-mono text-[10px] text-muted-foreground" dir="ltr">
                {selectedItems.slice(0, 8).map((item) => item.code).join(" · ")}
                {selectedItems.length > 8 ? ` +${faNumber(selectedItems.length - 8)}` : ""}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {selectedItems.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedMap(new Map())}
                className="min-h-11 rounded-xl border border-secondary/70 px-3 font-body text-xs text-muted-foreground hover:border-destructive/60 hover:text-destructive"
              >
                پاک کردن
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onConfirm(selectedItems)}
              disabled={selectedItems.length === 0}
              className="btn-gold min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {selectedItems.length > 0
                ? `تأیید ${faNumber(selectedItems.length)} پارچه`
                : "انتخاب پارچه"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
