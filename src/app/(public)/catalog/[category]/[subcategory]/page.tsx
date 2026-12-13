import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Layers, Phone, X } from "lucide-react";
import PageHero from "@/components/PageHero";
import { Section } from "@/components/ds";
import CategoryModelGrid from "@/components/catalog/CategoryModelGrid";
import CatalogPagination from "@/components/catalog/CatalogPagination";
import CatalogToolbar from "@/components/catalog/CatalogToolbar";
import {
  getCurtainCategories,
  getCurtainCategory,
  getCurtainModelsPage,
  getModelCounts,
} from "@/lib/server-data";
import { parseCatalogQuery, pathWithCatalogQuery, toSearchParams } from "@/lib/catalogParams";
import { pageMetadata } from "@/lib/seo";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { getRootCategories, parseSubs } from "@/lib/categoryTree";

export const revalidate = 3600;

interface CatalogSubcategoryPageProps {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** First paint is dynamic; known subcategories are statically prerendered. */
export async function generateStaticParams() {
  try {
    const categories = await getCurtainCategories(true);
    return getRootCategories(categories, { includeSpace: false }).flatMap((category) =>
      parseSubs(category.subcategories).map((sub) => ({
        category: category.slug,
        subcategory: sub.slug,
      })),
    );
  } catch {
    return [];
  }
}

async function getCategoryAndSubcategory(slug: string, subcategorySlug: string) {
  const category = await getCurtainCategory(slug).catch(() => null);
  if (!category || !category.inCatalog) return null;

  const subcategory =
    category.subcategories.find((sub) => sub.slug === subcategorySlug) ?? null;
  if (!subcategory) return null;

  return { category, subcategory };
}

export async function generateMetadata({
  params,
}: CatalogSubcategoryPageProps): Promise<Metadata> {
  const { category: slug, subcategory: subcategorySlug } = await params;
  const data = await getCategoryAndSubcategory(slug, subcategorySlug);

  if (!data) {
    return pageMetadata({
      title: "زیردسته پیدا نشد",
      description: "این زیردسته در کاتالوگ وجود ندارد.",
      path: `/catalog/${encodeURIComponent(slug)}/${encodeURIComponent(subcategorySlug)}/`,
      noIndex: true,
    });
  }

  const { category, subcategory } = data;
  return pageMetadata({
    title: `${subcategory.name} — ${category.name}`,
    description: `مدل‌ها و پارچه‌های زیردسته ${subcategory.name} از مجموعه ${category.name} را در کاتالوگ پرده آنتیک ببینید.`,
    path: `/catalog/${encodeURIComponent(category.slug)}/${encodeURIComponent(subcategory.slug)}/`,
    image: category.image ?? undefined,
  });
}

export default async function CatalogSubcategoryPage({
  params,
  searchParams,
}: CatalogSubcategoryPageProps) {
  const { category: slug, subcategory: subcategorySlug } = await params;
  const data = await getCategoryAndSubcategory(slug, subcategorySlug);

  if (!data) {
    notFound();
  }

  const { category, subcategory } = data;
  const resolvedSearchParams = (await searchParams) ?? {};
  const sp = toSearchParams(resolvedSearchParams);
  const query = parseCatalogQuery(sp);
  const subcategoryPath = `/catalog/${encodeURIComponent(category.slug)}/${encodeURIComponent(subcategory.slug)}`;
  const counts = await getModelCounts().catch(() => ({
    total: 0,
    byCategory: {} as Record<string, number>,
    bySubcategory: {} as Record<string, Record<string, number>>,
  }));
  const pageData = await getCurtainModelsPage({
    categorySlug: category.slug,
    subcategory: subcategory.slug,
    q: query.q,
    sort: query.sort,
    page: query.page,
    size: query.size,
  }).catch(() => ({
    items: [] as Record<string, unknown>[],
    total: 0,
    page: query.page,
    size: query.size,
    totalPages: 1,
  }));

  if (pageData.total > 0 && query.page > pageData.totalPages) {
    redirect(pathWithCatalogQuery(subcategoryPath, sp, { page: pageData.totalPages }));
  }

  const models = pageData.items;
  const siblingSubcategories = category.subcategories.filter(
    (sub) => sub.slug !== subcategory.slug,
  );
  const fa = (n: number) => n.toLocaleString("fa-IR");
  const rangeFrom = pageData.total === 0 ? 0 : (query.page - 1) * query.size + 1;
  const rangeTo = (query.page - 1) * query.size + models.length;

  return (
    <main className="bg-background pb-[var(--ds-section-y)]">
      <PageHero
        pageKey="catalog-category"
        compact
        eyebrow="کاتالوگ"
        title={subcategory.name}
        description={`مدل‌ها و پارچه‌های زیردسته ${subcategory.name} از مجموعه ${category.name}.`}
        breadcrumbs={[
          { label: "کاتالوگ", href: "/catalog" },
          { label: category.name, href: `/catalog/${encodeURIComponent(category.slug)}/` },
          { label: subcategory.name },
        ]}
        imageSrc={category.image ?? undefined}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-3 py-1.5 font-body text-xs text-foreground">
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden />
            {pageData.total.toLocaleString("fa-IR")} مدل
          </span>
        </div>
      </PageHero>

      {siblingSubcategories.length ? (
        <Section tight>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="ds-eyebrow">سایر زیردسته‌ها</p>
              <h2 className="ds-title mt-1 text-lg">
                زیردسته‌های {category.name}
              </h2>
            </div>
            <Link
              href={`/catalog/${encodeURIComponent(category.slug)}/`}
              className="ds-arrow-link"
            >
              همه مدل‌های {category.name}
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {siblingSubcategories.map((sub) => (
              <Link
                key={sub.slug}
                href={`/catalog/${encodeURIComponent(category.slug)}/${encodeURIComponent(sub.slug)}/`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border/70 bg-card/50 px-3.5 py-1.5 font-body text-xs text-foreground/80 transition-colors hover:border-primary/50 hover:text-primary"
              >
                {sub.name}
                {(counts.bySubcategory[category.slug]?.[sub.slug] ?? 0) > 0 ? (
                  <span className="rounded-full bg-secondary/70 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {(counts.bySubcategory[category.slug]?.[sub.slug] ?? 0).toLocaleString("fa-IR")}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </Section>
      ) : null}

      <Section tight>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ds-eyebrow">مدل‌ها</p>
            <h2 className="ds-title mt-1 text-lg sm:text-xl">
              مدل‌های {subcategory.name}
            </h2>
            {pageData.total > 0 ? (
              <p className="mt-1 font-body text-xs text-muted-foreground">
                نمایش {fa(rangeFrom)} تا {fa(rangeTo)} از {fa(pageData.total)} مدل
                {pageData.totalPages > 1 ? ` · صفحه ${fa(query.page)} از ${fa(pageData.totalPages)}` : ""}
              </p>
            ) : null}
          </div>
          <Link
            href={`/catalog/${encodeURIComponent(category.slug)}/`}
            className="ds-arrow-link"
          >
            بازگشت به {category.name}
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="mb-5">
          <Suspense
            fallback={<div className="h-11 animate-pulse rounded-xl bg-secondary/30" aria-hidden />}
          >
            <CatalogToolbar
              q={query.q}
              sort={query.sort}
              size={query.size}
              placeholder={`جستجو در ${subcategory.name} با کد، نام یا رنگ…`}
            />
          </Suspense>
          {query.q ? (
            <Link
              href={pathWithCatalogQuery(subcategoryPath, sp, { q: null, page: null })}
              className="mt-2 inline-flex min-h-9 items-center gap-1 rounded-full border border-border/70 px-3 font-body text-xs text-foreground/80 transition-colors hover:border-primary/60 hover:text-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              پاک‌کردن جستجو
            </Link>
          ) : null}
        </div>

        {models.length ? (
          <>
            <CategoryModelGrid models={models} />
            <CatalogPagination
              page={query.page}
              totalPages={pageData.totalPages}
              pathname={subcategoryPath}
              queryParams={Object.fromEntries(sp.entries())}
            />
          </>
        ) : query.q ? (
          <div className="rounded-2xl border border-dashed border-border/70 py-14 text-center">
            <p className="font-body text-sm text-muted-foreground">
              نتیجه‌ای برای «{query.q}» پیدا نشد. کد پارچه را دقیق‌تر بنویسید یا جستجو را پاک کنید.
            </p>
            <Link
              href={pathWithCatalogQuery(subcategoryPath, sp, { q: null, page: null })}
              className="ds-btn ds-btn--outline ds-btn--sm mt-4"
            >
              <X className="h-4 w-4" aria-hidden />
              پاک‌کردن جستجو
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 py-14 text-center">
            <p className="font-body text-sm text-muted-foreground">
              هنوز مدلی در این زیردسته ثبت نشده است.
            </p>
            <Link
              href={`/catalog/${encodeURIComponent(category.slug)}/`}
              className="ds-btn ds-btn--outline ds-btn--sm mt-4"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              بازگشت به {category.name}
            </Link>
          </div>
        )}
      </Section>

      <Section tight>
        <div className="ds-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-base font-bold text-foreground">
              انتخاب پارچه را به مشاور بسپارید
            </p>
            <p className="mt-1 font-body text-sm leading-7 text-muted-foreground">
              برای انتخاب رنگ، بافت و متراژ دقیق، کارشناسان ما کنار شما هستند.
            </p>
          </div>
          <a
            href={SITE_PHONE_HREF}
            className="ds-btn ds-btn--primary ds-btn--sm shrink-0"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden />
            مشاوره تلفنی
          </a>
        </div>
      </Section>
    </main>
  );
}
