import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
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
import { getRootCategories } from "@/lib/categoryTree";

export const revalidate = 3600;

interface CatalogCategoryPageProps {
  params: Promise<{ category: string }>;
}

/** First paint is dynamic; known categories are statically prerendered. */
export async function generateStaticParams() {
  try {
    const categories = await getCurtainCategories(true);
    return getRootCategories(categories, { includeSpace: false }).map((category) => ({
      category: category.slug,
    }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: CatalogCategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  try {
    const category = await getCurtainCategory(slug);
    if (!category || !category.inCatalog) {
      return pageMetadata({
        title: "دسته پیدا نشد",
        description: "این دسته در کاتالوگ وجود ندارد.",
        path: `/catalog/${encodeURIComponent(slug)}/`,
        noIndex: true,
      });
    }
    return pageMetadata({
      title: `${category.name} — کاتالوگ پرده`,
      description:
        category.description ||
        `مدل‌ها، پارچه‌ها و رنگ‌های دسته ${category.name} را در کاتالوگ پرده آنتیک ببینید.`,
      path: `/catalog/${encodeURIComponent(category.slug)}/`,
      image: category.image ?? undefined,
    });
  } catch {
    return pageMetadata({
      title: "کاتالوگ پرده",
      description: "مرور پارچه‌ها و بافت‌های پرده آنتیک.",
      path: `/catalog/${encodeURIComponent(slug)}/`,
    });
  }
}

export default async function CatalogCategoryPage({
  params,
}: CatalogCategoryPageProps) {
  const { category: slug } = await params;
  const category = await getCurtainCategory(slug).catch(() => null);

  if (!category || !category.inCatalog) {
    notFound();
  }

  // Subcategories that exist as standalone records live one level deeper.
  if (category.parent_slug) {
    redirect(
      `/catalog/${encodeURIComponent(category.parent_slug)}/${encodeURIComponent(category.slug)}/`,
    );
  }

  const models = await getModelsByCategory(category.slug).catch(() => []);
  const subcategories = category.subcategories;

  return (
    <main className="bg-background pb-[var(--ds-section-y)]">
      <PageHero
        pageKey="catalog-category"
        compact
        eyebrow="کاتالوگ"
        title={category.name}
        description={
          category.description ||
          `مدل‌ها، پارچه‌ها و رنگ‌های دسته ${category.name} را ببینید.`
        }
        breadcrumbs={[
          { label: "کاتالوگ", href: "/catalog" },
          { label: category.name },
        ]}
        imageSrc={category.image ?? undefined}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-3 py-1.5 font-body text-xs text-foreground">
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden />
            {models.length.toLocaleString("fa-IR")} مدل
          </span>
          {subcategories.length ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-background/40 px-3 py-1.5 font-body text-xs text-foreground">
              {subcategories.length.toLocaleString("fa-IR")} زیردسته
            </span>
          ) : null}
        </div>
      </PageHero>

      {subcategories.length ? (
        <Section tight>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="ds-eyebrow">زیردسته‌ها</p>
              <h2 className="ds-title mt-1 text-lg">انتخاب دقیق‌تر</h2>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
            {subcategories.map((sub) => (
              <Link
                key={sub.slug}
                href={`/catalog/${encodeURIComponent(category.slug)}/${encodeURIComponent(sub.slug)}/`}
                className="group relative overflow-hidden rounded-xl border border-border/70 bg-card/50 p-4 transition-colors hover:border-primary/50"
                aria-label={`مشاهده مدل‌های ${sub.name}`}
              >
                <span className="font-display text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                  {sub.name}
                </span>
                <span className="mt-1 block font-body text-xs text-muted-foreground">
                  مدل‌های {sub.name}
                </span>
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
              مدل‌های {category.name}
            </h2>
          </div>
          <Link href="/catalog" className="ds-arrow-link">
            همه دسته‌ها
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        {models.length ? (
          <CategoryModelGrid models={models} />
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 py-14 text-center">
            <p className="font-body text-sm text-muted-foreground">
              هنوز مدلی در این دسته ثبت نشده است.
            </p>
            <Link href="/catalog" className="ds-btn ds-btn--outline ds-btn--sm mt-4">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              بازگشت به کاتالوگ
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
