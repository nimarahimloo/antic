"use client";

import { useAuth } from "@/lib/AuthContext";
import { useMounted } from "@/hooks/useMounted";
import { HeroImage } from "@/components/ui/image";
import { Container } from "@/components/ds";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/ds/Breadcrumbs";
import { cn } from "@/lib/utils";

interface PageHeroProps {
  pageKey: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  children?: React.ReactNode;
  className?: string;
  /** Slightly shorter hero for index pages that need to show results quickly. */
  compact?: boolean;
  /** Overrides the CMS image when a page has a more relevant local visual. */
  imageSrc?: string;
}

export default function PageHero({
  pageKey,
  eyebrow,
  title,
  description,
  breadcrumbs,
  children,
  className = "",
  compact = false,
  imageSrc,
}: PageHeroProps) {
  const { appPublicSettings } = useAuth();
  // Page heroes from settings apply only after mount so the first client
  // render matches the server HTML exactly (hydration-safe).
  const mounted = useMounted();
  const heroes = mounted
    ? appPublicSettings?.public_settings?.page_heroes ||
      appPublicSettings?.public_settings?.pageHeroes ||
      {}
    : {};
  const cfg = (heroes && heroes[pageKey]) || {};
  const image = String(imageSrc || cfg.image || "").trim();
  const eye = String(cfg.eyebrow || eyebrow || "").trim();
  const head = String(cfg.title || title || "").trim();
  const desc = String(cfg.description || description || "").trim();

  return (
    <section className={cn("ds-hero", compact && "min-h-[13rem] sm:min-h-[15rem]", className)}>
      {image ? (
        <div className="ds-hero__media" aria-hidden>
          <HeroImage src={image} alt="" priority />
        </div>
      ) : (
        <div
          className="ds-hero__media"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse at 28% 18%, hsl(var(--primary) / 0.13), transparent 52%), radial-gradient(ellipse at 80% 90%, hsl(var(--secondary) / 0.65), transparent 65%), hsl(var(--card))",
          }}
        />
      )}
      <div className="ds-hero__veil" aria-hidden />
      <div className="ds-hero__content">
        <Container>
          <div className="max-w-3xl">
            {breadcrumbs?.length ? (
              <Breadcrumbs items={breadcrumbs} className="mb-5" />
            ) : null}
            <div className="ds-stack-sm">
              {eye ? <p className="ds-eyebrow">{eye}</p> : null}
              {head ? <h1 className="ds-hero__title">{head}</h1> : null}
              {desc ? <p className="ds-hero__description">{desc}</p> : null}
              {children ? <div className="pt-2">{children}</div> : null}
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
