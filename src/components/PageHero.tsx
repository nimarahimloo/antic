"use client";

import { useAuth } from "@/lib/AuthContext";
import { HeroImage } from "@/components/ui/image";
import { Container } from "@/components/ds";
import { cn } from "@/lib/utils";

interface PageHeroProps {
  pageKey: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function PageHero({
  pageKey,
  eyebrow,
  title,
  description,
  children,
  className = "",
}: PageHeroProps) {
  const { appPublicSettings } = useAuth();
  const heroes =
    appPublicSettings?.public_settings?.page_heroes ||
    appPublicSettings?.public_settings?.pageHeroes ||
    {};
  const cfg = (heroes && heroes[pageKey]) || {};
  const image = String(cfg.image || "").trim();
  const eye = String(cfg.eyebrow || eyebrow || "").trim();
  const head = String(cfg.title || title || "").trim();
  const desc = String(cfg.description || description || "").trim();

  return (
    <section className={cn("ds-hero", className)}>
      {image ? (
        <div className="ds-hero__media" aria-hidden>
          <HeroImage src={image} alt="" />
        </div>
      ) : (
        <div
          className="ds-hero__media"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse at 30% 20%, hsl(var(--primary) / 0.14), transparent 50%), hsl(var(--card))",
          }}
        />
      )}
      <div className="ds-hero__veil" aria-hidden />
      <div className="ds-hero__content">
        <Container>
          <div className="ds-stack-sm max-w-2xl">
            {eye ? <p className="ds-eyebrow">{eye}</p> : null}
            {head ? <h1 className="ds-display">{head}</h1> : null}
            {desc ? <p className="ds-lead">{desc}</p> : null}
            {children}
          </div>
        </Container>
      </div>
    </section>
  );
}
