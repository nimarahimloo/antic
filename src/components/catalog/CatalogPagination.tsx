"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { pathWithCatalogQuery } from "@/lib/catalogParams";

interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  /** Pathname the pagination lives on ("/catalog" or "/catalog/<slug>"). */
  pathname: string;
  /** Current query params (serializable so server pages can pass them). */
  queryParams: Record<string, string>;
  /** e.g. scroll the grid back into view after paging (interactive catalog). */
  onNavigate?: () => void;
}

function pageWindow(page: number, total: number): Array<number | "…"> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const windowed: Array<number | "…"> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) windowed.push("…");
    windowed.push(p);
  });
  return windowed;
}

/**
 * Numbered pagination for large fabric lists. Rendered as real links so
 * every page is refresh-stable and shareable; the active page is marked
 * with aria-current.
 */
export default function CatalogPagination({
  page,
  totalPages,
  pathname,
  queryParams,
  onNavigate,
}: CatalogPaginationProps) {
  if (totalPages <= 1) return null;
  const fa = (n: number) => n.toLocaleString("fa-IR");
  const items = pageWindow(page, totalPages);
  const hrefForPage = (target: number) =>
    pathWithCatalogQuery(pathname, new URLSearchParams(queryParams), { page: target });

  const linkClass =
    "flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-2 font-body text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <nav aria-label="صفحه‌بندی کاتالوگ" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link
          href={hrefForPage(page - 1)}
          prefetch={false}
          scroll={false}
          onClick={onNavigate}
          aria-label="صفحه قبلی"
          className={cn(linkClass, "border-border/70 bg-card text-foreground hover:border-primary/60 hover:text-primary")}
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">قبلی</span>
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(linkClass, "cursor-not-allowed border-border/40 text-muted-foreground/50")}>
          <ChevronRight className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">قبلی</span>
        </span>
      )}

      {items.map((item, index) =>
        item === "…" ? (
          <span key={`gap-${index}`} aria-hidden className="px-1 text-muted-foreground">
            …
          </span>
        ) : item === page ? (
          <span
            key={item}
            aria-current="page"
            aria-label={`صفحه ${fa(item)}، صفحه فعلی`}
            className={cn(linkClass, "border-primary bg-primary font-bold text-primary-foreground")}
          >
            {fa(item)}
          </span>
        ) : (
          <Link
            key={item}
            href={hrefForPage(item)}
            prefetch={false}
            scroll={false}
            onClick={onNavigate}
            aria-label={`صفحه ${fa(item)}`}
            className={cn(linkClass, "border-border/70 bg-card text-foreground hover:border-primary/60 hover:text-primary")}
          >
            {fa(item)}
          </Link>
        ),
      )}

      {page < totalPages ? (
        <Link
          href={hrefForPage(page + 1)}
          prefetch={false}
          scroll={false}
          onClick={onNavigate}
          aria-label="صفحه بعدی"
          className={cn(linkClass, "border-border/70 bg-card text-foreground hover:border-primary/60 hover:text-primary")}
        >
          <span className="hidden sm:inline">بعدی</span>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(linkClass, "cursor-not-allowed border-border/40 text-muted-foreground/50")}>
          <span className="hidden sm:inline">بعدی</span>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </span>
      )}
    </nav>
  );
}
