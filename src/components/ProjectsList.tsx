"use client";

import Link from "next/link";
import { useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { useSearchParams, useRouter, usePathname } from "next/navigation";

interface _ProjectCategory {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description: string;
}

interface ProjectsListProps {
  categories?: Array<{ id: string; name: string; slug: string; image: string | null; description: string }>;
  categoriesError?: boolean;
}

export default function ProjectsList({ categories = [], categoriesError = false }: ProjectsListProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const [isPending, startTransition] = useTransition();

  const activeCategory = searchParams.get("category") || undefined;

  const handleCategoryChange = (slug: string) => {
    const params = new URLSearchParams(searchParams);
    if (slug) params.set("category", slug);
    else params.delete("category");
    params.delete("subcategory");
    const query = params.toString();
    startTransition(() => replace(query ? `${pathname}?${query}` : pathname));
  };

  const filteredCategories = categories.filter((category) => !activeCategory || category.slug === activeCategory);

  if (categoriesError) {
    return (
      <div className="bg-background">
        <section className="mx-auto max-w-7xl px-5 py-12 lg:px-10 lg:py-16">
          <div className="py-12 text-center" role="alert">
            <p className="font-body text-sm text-muted-foreground">
              دریافت دسته‌بندی پروژه‌ها با خطا مواجه شد.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 font-body text-sm text-primary hover:underline"
            >
              تلاش دوباره
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!categories.length) {
    return (
      <div className="bg-background">
        <section className="mx-auto max-w-7xl px-5 py-12 lg:px-10 lg:py-16">
          <p className="py-12 text-center font-body text-sm text-muted-foreground">
            به‌زودی نمونه‌های جدید در این بخش قرار می‌گیرد.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-background">
      <section className="mx-auto max-w-7xl px-5 py-10 sm:py-12 lg:px-10 lg:py-16">
        <div className="mb-6 flex flex-wrap gap-2" aria-busy={isPending}>
          <button
            type="button"
            onClick={() => handleCategoryChange("")}
            aria-pressed={!activeCategory}
            className={`min-h-10 rounded-full border px-4 py-2 font-body text-sm transition-colors ${
              !activeCategory
                ? "border-primary bg-primary/10 text-primary"
                : "border-secondary/70 text-muted-foreground hover:border-primary/50"
            }`}
          >
            همه
          </button>
          {categories.map((category) => (
            <button
              key={category.slug}
              type="button"
              onClick={() => handleCategoryChange(category.slug)}
              aria-pressed={activeCategory === category.slug}
              className={`min-h-10 rounded-full border px-4 py-2 font-body text-sm transition-colors ${
                activeCategory === category.slug
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-secondary/70 text-muted-foreground hover:border-primary/50"
              }`}
            >
              {category.name}
            </button>
          ))}
          {isPending && (
            <span className="inline-flex min-h-10 items-center gap-2 px-2 font-body text-xs text-muted-foreground" role="status" aria-live="polite">
              <LoaderCircle className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              در حال به‌روزرسانی دسته‌ها…
            </span>
          )}
        </div>

        {filteredCategories.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6" aria-busy={isPending}>
            {filteredCategories.map((category, index) => (
              <Link
                key={category.slug}
                href={`/projects/category/${encodeURIComponent(category.slug)}`}
                className="group relative block aspect-[4/3] min-h-[220px] overflow-hidden rounded-2xl border border-secondary/50 bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-0"
              >
                {category.image ? (
                  <OptimizedImage
                    src={category.image}
                    alt={category.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    priority={index === 0}
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary/70 via-secondary/30 to-card" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-start sm:p-6">
                  <span className="mb-2 block font-display text-xs font-semibold text-white/75">
                    نمونه‌های اجراشده
                  </span>
                  <h3 className="font-display text-xl font-bold text-white sm:text-2xl">
                    {category.name}
                  </h3>
                  {category.description && (
                    <p className="mt-2 line-clamp-2 font-body text-sm leading-6 text-white/85">
                      {category.description}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="py-12 text-center font-body text-sm text-muted-foreground" role="status">
            برای این دسته هنوز نمونه‌ای ثبت نشده است.
          </p>
        )}

        <div className="mt-10 text-center sm:mt-12">
          <Link href="/catalog" className="inline-flex min-h-10 items-center font-body text-sm text-primary hover:underline">
            مشاهده کاتالوگ مدل‌ها
          </Link>
        </div>
      </section>
    </div>
  );
}
