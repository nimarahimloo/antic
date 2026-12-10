import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";

interface Collection {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  order: number;
  active: boolean;
}

/**
 * Curated collections grid.
 * `variant="page"` renders the full index (no rails, page heading);
 * the default variant is the home-page section.
 */
export default function CollectionsSection({
  collections = [],
  variant = "section",
}: {
  collections?: Collection[];
  variant?: "section" | "page" | "grid";
}) {
  const active = collections.filter((c) => c.active);
  if (!active.length) {
    if (variant !== "page") return null;
    return (
      <section className="ds-container pt-10 sm:pt-12 lg:pt-16" aria-labelledby="collections-page-heading">
        <p className="ds-eyebrow">کالکشن</p>
        <h1 id="collections-page-heading" className="ds-display mt-3">
          همه مجموعه‌ها
        </h1>
        <div className="ds-empty mt-8">
          <p className="ds-body text-muted-foreground">هنوز مجموعه‌ای منتشر نشده است. به‌زودی کالکشن‌های جدید اضافه می‌شوند.</p>
          <Link href="/catalog" className="ds-btn ds-btn--outline ds-btn--sm mt-1">
            مشاهده کاتالوگ پرده
          </Link>
        </div>
      </section>
    );
  }

  const isSection = variant === "section";
  const showHeader = variant !== "grid";
  const Heading = isSection ? "h2" : "h1";
  const headingId = isSection ? "collections-heading" : "collections-page-heading";

  return (
    <section
      className={
        isSection
          ? "ds-section ds-section--line bg-card/20"
          : variant === "grid"
            ? "ds-container pt-8 sm:pt-10 lg:pt-12"
            : "ds-container pt-10 sm:pt-12 lg:pt-16"
      }
      aria-labelledby={showHeader ? headingId : undefined}
    >
      <div className={isSection ? "ds-container" : undefined}>
        {showHeader ? (
        <div className="mb-7 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="ds-section-head mb-0">
            <p className="ds-eyebrow">کالکشن</p>
            <Heading id={headingId} className="ds-display">
              {isSection ? (
                <>
                  مجموعه‌های <span className="text-gold-gradient">منتخب</span>
                </>
              ) : (
                <>همه مجموعه‌ها</>
              )}
            </Heading>
            <p className="ds-lead">
              {isSection
                ? "ترکیب‌های آماده از بافت و رنگ، برای وقتی می‌خواهید سریع‌تر انتخاب کنید."
                : "ترکیب‌های آماده از بافت و رنگ برای فضاهای مختلف؛ انتخاب را ساده‌تر می‌کند."}
            </p>
          </div>
          {isSection ? (
            <Link href="/collections" className="ds-arrow-link shrink-0">
              همه مجموعه‌ها
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            </Link>
          ) : (
            <span className="ds-meta shrink-0">{active.length.toLocaleString("fa-IR")} مجموعه</span>
          )}
        </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
          {active.map((collection, index) => (
            <Link
              key={collection.slug}
              href={`/collections/${collection.slug}`}
              className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors duration-300 hover:border-primary/50"
              aria-label={`مشاهده مجموعه ${collection.title}`}
            >
              <div className="ds-media aspect-[3/4]">
                {collection.coverImage ? (
                  <OptimizedImage
                    src={collection.coverImage}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary via-card to-background" />
                )}
                <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background)/0.02)_24%,hsl(var(--background)/0.42)_56%,hsl(var(--background)/0.94)_100%)]" />
                <span className="ds-num absolute right-3 top-3 rounded-full border border-foreground/15 bg-background/50 px-2 py-1 text-xs text-foreground/85 backdrop-blur">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
                  <h3 className="font-display text-[0.95rem] font-bold leading-6 text-foreground sm:text-base">
                    {collection.title}
                  </h3>
                  {collection.description ? (
                    <p className="mt-1 line-clamp-2 font-body text-xs leading-5 text-foreground/65 sm:text-xs sm:leading-6">
                      {collection.description}
                    </p>
                  ) : null}
                  <span className="mt-2 inline-flex min-h-7 items-center gap-1.5 font-display text-xs font-bold text-primary">
                    مشاهده مجموعه
                    <ArrowLeft
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1"
                      aria-hidden
                    />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
