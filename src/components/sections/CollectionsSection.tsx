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
 * Server Component — curated collections grid on the home page.
 */
export default function CollectionsSection({
  collections = [],
}: {
  collections?: Collection[];
}) {
  const active = collections.filter((c) => c.active);
  if (!active.length) return null;

  return (
    <section className="ds-section" aria-labelledby="collections-heading">
      <div className="ds-container">
        <header className="mx-auto mb-12 max-w-2xl text-center ds-stack-sm">
          <p className="ds-eyebrow">کالکشن</p>
          <h2 id="collections-heading" className="ds-display">
            مجموعه‌های <span className="text-gold-gradient">منتخب</span>
          </h2>
          <p className="ds-lead mx-auto">
            کاوش در مجموعه‌های پرده آنتیک برای یافتن سبک و بافت مناسب فضای شما
          </p>
        </header>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {active.map((collection) => (
            <Link
              key={collection.slug}
              href={`/collections/${collection.slug}`}
              className="ds-card group block overflow-hidden transition-shadow duration-300 hover:shadow-[var(--ds-shadow-gold)]"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                {collection.coverImage ? (
                  <OptimizedImage
                    src={collection.coverImage}
                    alt={collection.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-[#d9cfc0] via-[#b5a48c] to-[#8f7d64]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/25 to-transparent" />
              </div>
              <div className="p-5">
                <p className="ds-eyebrow mb-2">مجموعه</p>
                <h3 className="ds-title transition-colors group-hover:text-primary">
                  {collection.title}
                </h3>
                {collection.description ? (
                  <p className="mt-2 line-clamp-2 ds-body text-sm text-muted-foreground">
                    {collection.description}
                  </p>
                ) : null}
                <span className="mt-4 inline-flex items-center gap-1.5 font-body text-xs text-primary">
                  مشاهده
                  <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
