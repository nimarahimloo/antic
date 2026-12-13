"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import {
  CATALOG_PAGE_SIZES,
  CATALOG_SORTS,
  DEFAULT_CATALOG_PAGE_SIZE,
  pathWithCatalogQuery,
  type CatalogPageSize,
  type CatalogSortKey,
} from "@/lib/catalogParams";

interface CatalogToolbarProps {
  q: string;
  sort: CatalogSortKey;
  size: CatalogPageSize;
  placeholder?: string;
}

/**
 * Search + sort + page-size controls for large fabric lists.
 * Every change is written to the URL query (debounced for typing), so a
 * refresh, back-button or shared link restores the exact same view.
 * Works on any pathname (/catalog or /catalog/<category>).
 */
export default function CatalogToolbar({
  q,
  sort,
  size,
  placeholder = "جستجو با کد، نام، رنگ یا بافت…",
}: CatalogToolbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [input, setInput] = useState(q);
  const [syncedQ, setSyncedQ] = useState(q);
  // External URL changes (back/forward, category switch) resync the input
  // during render — the recommended React pattern, no effect needed.
  if (q !== syncedQ) {
    setSyncedQ(q);
    setInput(q);
  }

  const replaceQuery = (patch: Parameters<typeof pathWithCatalogQuery>[2]) => {
    router.replace(pathWithCatalogQuery(pathname, searchParams, patch), { scroll: false });
  };

  // Debounced search → URL. Runs only when the typed text differs from the
  // URL, so external syncs never loop.
  useEffect(() => {
    if (input.trim() === q) return;
    const timer = setTimeout(() => {
      replaceQuery({ q: input.trim() || null });
    }, 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, q]);

  const controlClass =
    "min-h-11 rounded-xl border border-border/70 bg-card px-3 font-body text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="flex flex-wrap items-end gap-2 sm:gap-3" role="search" aria-label="جستجو و مرتب‌سازی پارچه‌ها">
      <div className="relative min-w-[200px] flex-1">
        <Search
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          aria-label="جستجو در پارچه‌ها"
          className="min-h-11 w-full rounded-xl border border-border/70 bg-card py-2 pe-10 ps-10 font-body text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-search-cancel-button]:hidden"
        />
        {input ? (
          <button
            type="button"
            onClick={() => {
              setInput("");
              replaceQuery({ q: null });
            }}
            aria-label="پاک‌کردن جستجو"
            className="absolute left-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      <label className="flex items-center gap-2">
        <span className="font-body text-xs text-muted-foreground">مرتب‌سازی</span>
        <select
          value={sort}
          aria-label="مرتب‌سازی پارچه‌ها"
          onChange={(e) => {
            const value = e.target.value as CatalogSortKey;
            replaceQuery({ sort: value === "new" ? null : value });
          }}
          className={controlClass}
        >
          {(Object.entries(CATALOG_SORTS) as Array<[CatalogSortKey, { label: string }]>).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2">
        <span className="font-body text-xs text-muted-foreground">در صفحه</span>
        <select
          value={size}
          aria-label="تعداد پارچه در هر صفحه"
          onChange={(e) => {
            const value = Number(e.target.value) as CatalogPageSize;
            replaceQuery({ size: value === DEFAULT_CATALOG_PAGE_SIZE ? null : value });
          }}
          className={controlClass}
        >
          {CATALOG_PAGE_SIZES.map((value) => (
            <option key={value} value={value}>
              {value.toLocaleString("fa-IR")} مدل
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
