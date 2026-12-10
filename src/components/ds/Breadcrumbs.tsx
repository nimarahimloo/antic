import Link from "next/link";
import { ChevronLeft, Home } from "lucide-react";
import { cn } from "@/lib/utils";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumbs({
  items,
  className,
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  if (!items.length) return null;

  return (
    <nav aria-label="مسیر صفحه" className={cn("w-full", className)}>
      <ol className="flex flex-wrap items-center gap-1.5 font-body text-[13px] font-medium text-foreground/85">
        <li>
          <Link
            href="/"
            className="inline-flex min-h-7 items-center gap-1.5 transition-colors hover:text-primary"
          >
            <Home className="h-3.5 w-3.5" aria-hidden />
            خانه
          </Link>
        </li>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
              <ChevronLeft className="h-3 w-3 text-primary/80" aria-hidden />
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-7 items-center transition-colors hover:text-primary"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className="inline-flex min-h-7 items-center font-bold text-primary"
                  aria-current={isLast ? "page" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
