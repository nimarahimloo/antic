import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Layers, Phone } from "lucide-react";
import PageHero from "@/components/PageHero";
import { Section } from "@/components/ds";
import CategoryModelGrid from "@/components/catalog/CategoryModelGrid";
import {
  getCurtainCategories,
  getCurtainCategory,
  getModelsByCategory,
} from "@/lib/server-data";
import { pageMetadata } from "@/lib/seo";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { getRootCategories, parseSubs } from "@/lib/categoryTree";

export const revalidate = 3600;

interface CatalogSubcategoryPageProps {
  params: Promise<{ category: string; subcategory: string }>;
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
}: CatalogSubcategoryPageProps) {
  const { category: slug, subcategory: subcategorySlug } = await params;
  const data = await getCategoryAndSubcategory(slug, subcategorySlug);

  if (!data) {
    notFound();
  }

  const { category, subcategory } = data;
  const models = await getModelsByCategory(category.slug, subcategory.slug).catch(
    () => [],
  );
  const siblingSubcategories = category.subcategories.filter(
    (sub) => sub.slug !== subcategory.slug,
  );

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
            {models.length.toLocaleString("fa-IR")} مدل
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
                className="inline-flex min-h-9 items-center rounded-full border border-border/70 bg-card/50 px-3.5 py-1.5 font-body text-xs text-foreground/80 transition-colors hover:border-primary/50 hover:text-primary"
              >
                {sub.name}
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
          </div>
          <Link
            href={`/catalog/${encodeURIComponent(category.slug)}/`}
            className="ds-arrow-link"
          >
            بازگشت به {category.name}
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        {models.length ? (
          <CategoryModelGrid models={models} />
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
