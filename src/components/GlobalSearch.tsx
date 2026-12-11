"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  FileText,
  FolderKanban,
  History,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  SearchX,
  Shapes,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";
const OPEN_EVENT = "antic:search:open";
const RECENTS_KEY = "antic:recent-search-items";
const MAX_RECENTS = 6;
const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 140;
const faFormatter = new Intl.NumberFormat("fa-IR");

type SearchType = "model" | "category" | "project" | "product" | "shop-category" | "collection" | "page";
type TypeFilter = "all" | SearchType;

interface SearchItem {
  type: string;
  id: string;
  title: string;
  subtitle?: string;
  image?: string | null;
  href: string;
}

interface SearchGroup {
  type: string;
  total: number;
  items: SearchItem[];
}

interface SearchResponse {
  q?: string;
  total: number;
  tookMs: number;
  cached?: boolean;
  minimumQueryLength?: number;
  groups: SearchGroup[];
  results: SearchItem[];
}

interface RecentItem extends SearchItem {
  visitedAt: number;
}

const TYPE_META: Record<string, { label: string; groupLabel: string; icon: typeof Layers }> = {
  model: { label: "مدل پرده", groupLabel: "مدل‌های کاتالوگ", icon: Layers },
  category: { label: "دسته کاتالوگ", groupLabel: "دسته‌های کاتالوگ", icon: Tag },
  project: { label: "نمونه اجرا", groupLabel: "نمونه‌های اجرا", icon: FolderKanban },
  product: { label: "محصول", groupLabel: "محصولات فروشگاه", icon: ShoppingBag },
  "shop-category": { label: "دسته فروشگاه", groupLabel: "دسته‌های فروشگاه", icon: Tag },
  collection: { label: "کالکشن", groupLabel: "مجموعه‌ها", icon: Shapes },
  page: { label: "صفحه", groupLabel: "صفحات سایت", icon: FileText },
};

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "model", label: "مدل پرده" },
  { value: "category", label: "دسته کاتالوگ" },
  { value: "project", label: "نمونه اجرا" },
  { value: "product", label: "محصول" },
  { value: "shop-category", label: "دسته فروشگاه" },
  { value: "collection", label: "کالکشن" },
  { value: "page", label: "صفحه" },
];

const QUICK_LINKS: SearchItem[] = [
  { type: "page", id: "quick-catalog", title: "کاتالوگ پرده", subtitle: "مدل‌ها و دسته‌بندی‌های پرده", href: "/catalog" },
  { type: "page", id: "quick-projects", title: "نمونه‌های اجرا", subtitle: "پروژه‌های اجراشده در فضاهای واقعی", href: "/projects" },
  { type: "page", id: "quick-shop", title: "فروشگاه لوازم جانبی", subtitle: "ریل، قلاب، بند و اکسسوری پرده", href: "/shop" },
  { type: "page", id: "quick-collections", title: "مجموعه‌ها", subtitle: "کالکشن‌های منتخب پرده و پارچه", href: "/collections" },
  { type: "page", id: "quick-connect", title: "طراحی آنلاین پرده", subtitle: "اتاق را با پرده دلخواهتان ببینید", href: "/connect" },
  { type: "page", id: "quick-contact", title: "تماس و مشاوره", subtitle: "راه‌های ارتباط با پرده آنتیک", href: "/contact" },
];

function faNum(value: number): string {
  return faFormatter.format(value);
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const REMOVED_CHARS = /[\u200c\u200d\u200e\u200f\u064b-\u065f\u0670\u0640]/;

/** Per-character mirror of the backend normalizer, keeping an index map. */
function normalizeForMatch(input: string): { text: string; indexMap: number[] } {
  let text = "";
  const indexMap: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    const raw = input[i];
    let char = raw.toLowerCase();
    if (char === "ي" || char === "ى" || char === "ئ") char = "ی";
    else if (char === "ك") char = "ک";
    else if (char === "ة" || char === "ۀ") char = "ه";
    else if (char === "أ" || char === "إ" || char === "آ") char = "ا";
    else if (char === "ؤ") char = "و";
    else if (FA_DIGITS.includes(char)) char = String(FA_DIGITS.indexOf(char));
    else if (AR_DIGITS.includes(char)) char = String(AR_DIGITS.indexOf(char));
    if (REMOVED_CHARS.test(char)) continue;
    if (!/[\p{L}\p{N}\s\-_.]/u.test(char)) char = " ";
    text += char;
    indexMap.push(i);
  }
  return { text, indexMap };
}

function matchTokens(query: string): string[] {
  const { text } = normalizeForMatch(query);
  const tokens = text
    .split(/[\s،,.–—_/|:;+()[\]{}«»"'!?？-]+/u)
    .filter((token) => token.length >= MIN_QUERY_LENGTH);
  return Array.from(new Set(tokens));
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const tokens = useMemo(() => matchTokens(query), [query]);
  if (!tokens.length || !text) return <>{text}</>;

  const { text: normalized, indexMap } = normalizeForMatch(text);
  const ranges: [number, number][] = [];
  for (const token of tokens) {
    let from = 0;
    for (;;) {
      const at = normalized.indexOf(token, from);
      if (at === -1) break;
      ranges.push([indexMap[at], indexMap[at + token.length - 1] + 1]);
      from = at + Math.max(1, token.length);
    }
  }
  if (!ranges.length) return <>{text}</>;

  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([start, end], index) => {
    if (start > cursor) parts.push(<span key={`p${index}`}>{text.slice(cursor, start)}</span>);
    parts.push(
      <mark
        key={`m${index}`}
        className="rounded-sm bg-primary/25 px-px font-bold text-inherit"
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  });
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);
  return <>{parts}</>;
}

function loadRecents(): RecentItem[] {
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentItem[];
    return Array.isArray(parsed) ? parsed.filter((item) => item && item.href && item.title) : [];
  } catch {
    return [];
  }
}

export default function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [active, setActive] = useState(0);
  const [recents, setRecents] = useState<RecentItem[]>([]);
  const [retryNonce, setRetryNonce] = useState(0);

  const router = useRouter();
  const pathname = usePathname();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef(new Map<string, SearchResponse>());

  const trimmedQuery = query.trim();
  const showIdleState = trimmedQuery.length < MIN_QUERY_LENGTH;
  const groups = useMemo<SearchGroup[]>(() => {
    const source = showIdleState ? null : data;
    if (!source) return [];
    if (Array.isArray(source.groups) && source.groups.length) return source.groups;
    if (Array.isArray(source.results) && source.results.length) {
      return [{ type: source.results[0].type, total: source.results.length, items: source.results }];
    }
    return [];
  }, [data, showIdleState]);

  const flatItems = useMemo<SearchItem[]>(
    () => groups.flatMap((group) => group.items),
    [groups],
  );

  const groupOffsets = useMemo(() => {
    const offsets = new Map<string, number>();
    let offset = 0;
    for (const group of groups) {
      offsets.set(group.type, offset);
      offset += group.items.length;
    }
    return offsets;
  }, [groups]);

  useEffect(() => {
    // localStorage is only available after mount (SSR/hydration safety).
    setRecents(loadRecents()); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    setOpen(false); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pathname]);

  useEffect(() => {
    const openSearch = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener(OPEN_EVENT, openSearch);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_EVENT, openSearch);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    if (trimmedQuery.length < MIN_QUERY_LENGTH) {
      abortRef.current?.abort();
      return;
    }

    const cacheKey = `${typeFilter}|${trimmedQuery}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setData(cached);
      setActive(0);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const params = new URLSearchParams({
          q: trimmedQuery,
          perType: "8",
          limit: "80",
        });
        if (typeFilter !== "all") params.set("types", typeFilter);
        const response = await fetch(`${API_BASE}/search?${params.toString()}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error(`search failed: ${response.status}`);
        const payload = (await response.json()) as SearchResponse;
        if (controller.signal.aborted) return;
        const normalized: SearchResponse = {
          ...payload,
          groups: Array.isArray(payload.groups) ? payload.groups : [],
          results: Array.isArray(payload.results) ? payload.results : [],
          total: typeof payload.total === "number" ? payload.total : 0,
          tookMs: typeof payload.tookMs === "number" ? payload.tookMs : 0,
        };
        cacheRef.current.set(cacheKey, normalized);
        if (cacheRef.current.size > 60) {
          const oldest = cacheRef.current.keys().next().value;
          if (oldest) cacheRef.current.delete(oldest);
        }
        setData(normalized);
        setActive(0);
        setError(null);
      } catch (fetchError) {
        if (fetchError instanceof Error && fetchError.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setError("دریافت نتایج با خطا مواجه شد. اتصال را بررسی کنید و دوباره تلاش کنید.");
          setData(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [open, trimmedQuery, typeFilter, retryNonce]);

  useEffect(() => {
    if (!open || !flatItems.length) return;
    itemRefs.current[active]?.scrollIntoView({ block: "nearest" });
  }, [active, flatItems.length, open]);

  const saveRecent = useCallback((item: SearchItem) => {
    setRecents((previous) => {
      const next: RecentItem[] = [
        { ...item, visitedAt: Date.now() },
        ...previous.filter((recent) => recent.href !== item.href),
      ].slice(0, MAX_RECENTS);
      try {
        window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      } catch {
        // Storage may be unavailable (private mode); recents are best-effort.
      }
      return next;
    });
  }, []);

  const navigate = useCallback(
    (item: SearchItem) => {
      if (!item.href) return;
      saveRecent(item);
      setOpen(false);
      router.push(item.href);
    },
    [router, saveRecent],
  );

  const removeRecent = useCallback((href: string) => {
    setRecents((previous) => {
      const next = previous.filter((recent) => recent.href !== href);
      try {
        window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      } catch {
        // best-effort
      }
      return next;
    });
  }, []);

  const clearRecents = useCallback(() => {
    setRecents([]);
    try {
      window.localStorage.removeItem(RECENTS_KEY);
    } catch {
      // best-effort
    }
  }, []);

  const submitActive = useCallback(() => {
    const item = flatItems[active] || flatItems[0];
    if (item) navigate(item);
  }, [active, flatItems, navigate]);

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && flatItems.length) {
      event.preventDefault();
      setActive((current) => (current + 1) % flatItems.length);
    } else if (event.key === "ArrowUp" && flatItems.length) {
      event.preventDefault();
      setActive((current) => (current - 1 + flatItems.length) % flatItems.length);
    } else if (event.key === "Home" && flatItems.length) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && flatItems.length) {
      event.preventDefault();
      setActive(flatItems.length - 1);
    }
  };

  const announcement = loading
    ? "در حال جستجو…"
    : trimmedQuery.length < MIN_QUERY_LENGTH
      ? ""
      : error
        ? error
        : data
          ? `${faNum(data.total)} نتیجه برای «${trimmedQuery}» پیدا شد`
          : "";

  const renderItem = (
    item: SearchItem,
    index: number,
    showHighlight: boolean,
    interactive = true,
  ) => {
    const meta = TYPE_META[item.type] || TYPE_META.page;
    const Icon = meta.icon;
    const isActive = interactive && index === active;
    return (
      <button
        key={`${item.type}-${item.id}-${item.href}-${index}`}
        ref={(element) => {
          itemRefs.current[index] = element;
        }}
        id={`${listboxId}-option-${index}`}
        type="button"
        role="option"
        aria-selected={isActive}
        tabIndex={-1}
        onMouseEnter={() => interactive && setActive(index)}
        onClick={() => navigate(item)}
        className={cn(
          "flex w-full items-center gap-3 px-3 py-2.5 text-right transition-colors sm:px-4",
          isActive ? "bg-primary/10" : "hover:bg-secondary/40",
        )}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-background">
          {item.image ? (
            <OptimizedImage
              src={item.image}
              alt=""
              width={48}
              height={48}
              className="h-full w-full object-cover"
            />
          ) : (
            <Icon className="h-5 w-5 text-primary" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-sm font-bold text-foreground">
            {showHighlight ? <HighlightedText text={item.title} query={trimmedQuery} /> : item.title}
          </span>
          <span className="mt-0.5 block truncate font-body text-xs text-muted-foreground">
            {item.subtitle ? (
              showHighlight ? (
                <HighlightedText text={item.subtitle} query={trimmedQuery} />
              ) : (
                item.subtitle
              )
            ) : (
              meta.label
            )}
          </span>
        </span>
        {isActive ? (
          <CornerDownLeft className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        ) : (
          <span className="shrink-0 rounded-full bg-secondary/60 px-2 py-0.5 font-body text-[11px] text-muted-foreground">
            {meta.label}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="جستجو در سایت"
        aria-haspopup="dialog"
        className="hidden h-10 w-52 items-center gap-2 rounded-full border border-border/80 bg-card/60 px-3.5 font-body text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:inline-flex xl:w-64"
      >
        <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-right">جستجو در سایت…</span>
        <kbd
          className="ds-latin hidden shrink-0 rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground lg:inline-block"
          aria-hidden
        >
          Ctrl K
        </kbd>
      </button>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="جستجو در سایت"
        aria-haspopup="dialog"
        className="ds-icon-btn h-10 w-10 sm:hidden"
      >
        <Search className="h-4 w-4" aria-hidden />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="flex h-[min(42rem,92dvh)] max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-3xl border-border/80 bg-card p-0 shadow-2xl"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <DialogTitle className="sr-only">جستجو در سایت</DialogTitle>
          <DialogDescription className="sr-only">
            جستجو در مدل‌های پرده، نمونه‌های اجرا، محصولات فروشگاه، مجموعه‌ها و صفحات سایت
          </DialogDescription>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              submitActive();
            }}
            className="flex shrink-0 items-center gap-2.5 border-b border-border/70 px-4 py-3.5 sm:px-5"
          >
            <Search className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKeyDown}
              placeholder="نام، کد مدل، رنگ، پارچه یا محصول…"
              className="min-w-0 flex-1 bg-transparent font-body text-base text-foreground outline-none placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:hidden"
              autoComplete="off"
              aria-label="جستجو در سایت"
              role="combobox"
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-expanded={open && !showIdleState && flatItems.length > 0}
              aria-controls={listboxId}
              aria-activedescendant={
                !showIdleState && flatItems.length > 0
                  ? `${listboxId}-option-${active}`
                  : undefined
              }
            />
            {loading && !showIdleState ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden />
            ) : query ? (
              <button
                type="button"
                aria-label="پاک کردن جستجو"
                onClick={() => {
                  setQuery("");
                  setData(null);
                  setError(null);
                  inputRef.current?.focus();
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="بستن جستجو"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </form>

          <div
            className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border/60 px-4 py-2.5 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="فیلتر نوع نتیجه"
          >
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={typeFilter === filter.value}
                onClick={() => {
                  setTypeFilter(filter.value);
                  setActive(0);
                }}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 font-body text-xs transition-colors",
                  typeFilter === filter.value
                    ? "border-primary bg-primary font-bold text-primary-foreground"
                    : "border-border/80 bg-background/60 text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {showIdleState ? (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 [scrollbar-gutter:stable] sm:px-5">
              {trimmedQuery.length === 1 ? (
                <p className="mb-4 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 font-body text-xs leading-6 text-foreground">
                  برای جستجوی دقیق‌تر حداقل {faNum(MIN_QUERY_LENGTH)} حرف بنویسید.
                </p>
              ) : null}

              {recents.length ? (
                <section aria-label="بازدیدهای اخیر" className="mb-5">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-foreground">
                      <History className="h-4 w-4 text-primary" aria-hidden />
                      بازدیدهای اخیر
                    </h3>
                    <button
                      type="button"
                      onClick={clearRecents}
                      className="flex items-center gap-1 font-body text-[11px] text-muted-foreground transition-colors hover:text-primary"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      پاک کردن همه
                    </button>
                  </div>
                  <div className="overflow-hidden rounded-2xl border border-border/60 bg-background/50">
                    {recents.map((item, index) => (
                      <div
                        key={`${item.href}-${item.visitedAt}`}
                        className="flex items-center border-b border-border/50 last:border-0"
                      >
                        <div className="min-w-0 flex-1">
                          {renderItem(item, recents.length + index, false, false)}
                        </div>
                        <button
                          type="button"
                          aria-label={`حذف ${item.title} از بازدیدهای اخیر`}
                          onClick={() => removeRecent(item.href)}
                          className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-primary"
                        >
                          <X className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              <section aria-label="دسترسی سریع">
                <h3 className="mb-2 font-display text-sm font-bold text-foreground">دسترسی سریع</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {QUICK_LINKS.map((item) => {
                    const meta = TYPE_META[item.type] || TYPE_META.page;
                    const Icon = meta.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item)}
                        className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background/50 px-3 py-2.5 text-right transition-colors hover:border-primary/50 hover:bg-primary/5"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                          <Icon className="h-4 w-4 text-primary" aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-body text-xs font-bold text-foreground">
                            {item.title}
                          </span>
                          <span className="block truncate font-body text-[11px] text-muted-foreground">
                            {item.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <p className="mt-4 font-body text-[11px] leading-6 text-muted-foreground">
                می‌توانید بر اساس نام، کد مدل («A-101»)، رنگ، پارچه یا نوع فضا («آشپزخانه») جستجو کنید؛
                نتایج به‌صورت زنده و دسته‌بندی‌شده نمایش داده می‌شوند.
              </p>
            </div>
          ) : error && !data ? (
            <div className="flex min-h-0 flex-1 animate-in flex-col items-center justify-center gap-3 overflow-y-auto px-6 py-14 text-center fade-in duration-150 [scrollbar-gutter:stable]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                <SearchX className="h-6 w-6 text-primary" aria-hidden />
              </span>
              <p className="max-w-sm font-body text-sm leading-7 text-muted-foreground">{error}</p>
              <button
                type="button"
                onClick={() => setRetryNonce((value) => value + 1)}
                className="ds-btn ds-btn--outline ds-btn--sm"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                تلاش دوباره
              </button>
            </div>
          ) : !data ? (
            <div className="min-h-0 flex-1 animate-in space-y-2 overflow-y-auto px-4 py-4 fade-in duration-150 [scrollbar-gutter:stable] sm:px-5" aria-hidden>
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex animate-pulse items-center gap-3 rounded-2xl px-2 py-2">
                  <div className="h-12 w-12 shrink-0 rounded-xl bg-secondary/70" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-1/2 rounded-full bg-secondary/70" />
                    <div className="h-3 w-1/3 rounded-full bg-secondary/50" />
                  </div>
                </div>
              ))}
            </div>
          ) : flatItems.length ? (
            <div
              className={cn(
                "min-h-0 flex-1 overflow-y-auto py-2 transition-opacity duration-150 [scrollbar-gutter:stable]",
                loading && "opacity-60",
              )}
              aria-busy={loading}
            >
              <div id={listboxId} role="listbox" aria-label="نتایج جستجو">
                {groups.map((group) => {
                  const meta = TYPE_META[group.type] || TYPE_META.page;
                  const Icon = meta.icon;
                  const offset = groupOffsets.get(group.type) || 0;
                  const labelId = `${listboxId}-group-${group.type}`;
                  return (
                    <section key={group.type} role="group" aria-labelledby={labelId}>
                      <div
                        id={labelId}
                        className="sticky top-0 z-10 flex items-center justify-between bg-card/95 px-4 py-2 backdrop-blur sm:px-5"
                      >
                        <h3 className="flex items-center gap-1.5 font-body text-xs font-bold text-muted-foreground">
                          <Icon className="h-4 w-4 text-primary" aria-hidden />
                          {meta.groupLabel}
                        </h3>
                        <span className="font-body text-[11px] text-muted-foreground/80">
                          {faNum(group.total)} نتیجه
                        </span>
                      </div>
                      {group.items.map((item, itemIndex) =>
                        renderItem(item, offset + itemIndex, true),
                      )}
                      {group.total > group.items.length ? (
                        <p className="px-4 py-1.5 font-body text-[11px] text-muted-foreground/80 sm:px-5">
                          و {faNum(group.total - group.items.length)} نتیجه دیگر در این بخش — با
                          فیلتر بالا بررسی کنید.
                        </p>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 animate-in flex-col items-center justify-center gap-3 overflow-y-auto px-6 py-14 text-center fade-in duration-150 [scrollbar-gutter:stable]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                <SearchX className="h-6 w-6 text-primary" aria-hidden />
              </span>
              <p className="font-display text-base font-bold text-foreground">
                نتیجه‌ای برای «{trimmedQuery}» پیدا نشد
              </p>
              <p className="max-w-sm font-body text-xs leading-6 text-muted-foreground">
                املای کلمه را بررسی کنید یا عبارت کوتاه‌تری بنویسید؛ مثلاً فقط نام مدل، کد آن یا رنگش را جستجو کنید.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setData(null);
                  inputRef.current?.focus();
                }}
                className="ds-btn ds-btn--outline ds-btn--sm"
              >
                پاک کردن جستجو
              </button>
            </div>
          )}

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/70 bg-background/50 px-4 py-2.5 font-body text-[11px] text-muted-foreground sm:px-5">
            <div className="hidden items-center gap-4 sm:flex">
              <span className="flex items-center gap-1.5">
                <span className="flex items-center gap-0.5">
                  <kbd className="inline-flex h-5 w-5 items-center justify-center rounded border border-border bg-card">
                    <ArrowUp className="h-3 w-3" aria-hidden />
                  </kbd>
                  <kbd className="inline-flex h-5 w-5 items-center justify-center rounded border border-border bg-card">
                    <ArrowDown className="h-3 w-3" aria-hidden />
                  </kbd>
                </span>
                جابه‌جایی
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-card px-1">
                  <CornerDownLeft className="h-3 w-3" aria-hidden />
                </kbd>
                Enter انتخاب
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="ds-latin inline-flex h-5 items-center justify-center rounded border border-border bg-card px-1.5 text-[10px]">
                  Esc
                </kbd>
                بستن
              </span>
            </div>
            <span aria-hidden>
              {loading && !showIdleState
                ? "در حال جستجو…"
                : data && !showIdleState
                  ? `${faNum(data.total)} نتیجه · ${faNum(data.tookMs)} میلی‌ثانیه${
                      data.cached ? " · کش سرور" : ""
                    }`
                  : "جستجو در همه بخش‌های سایت"}
            </span>
          </div>
        </DialogContent>
      </Dialog>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </>
  );
}

