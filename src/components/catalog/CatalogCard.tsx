"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Heart } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { mediaUrl } from "@/lib/mediaUrl";
import { cn } from "@/lib/utils";
import { useSavedCurtains } from "@/hooks/useSavedCurtains";

interface Model {
  id: string;
  code: string;
  name: string;
  install_image?: string;
  image?: string;
  color_code?: string;
  fabric?: string;
  color?: string;
}

interface CatalogCardProps {
  model: Model;
  active?: boolean;
  onClick?: () => void;
  /** When set, the card navigates to this URL instead of firing `onClick`. */
  href?: string;
}

interface InstallBadgeProps {
  visible: boolean;
}

export function InstallBadge({ visible }: InstallBadgeProps) {
  if (!visible) return null;
  return (
    <span className="absolute bottom-2 left-2 rounded-full border border-foreground/15 bg-background/70 px-2 py-0.5 font-body text-xs text-primary backdrop-blur">
      نمونه نصب
    </span>
  );
}

interface ColorSwatchProps {
  colorCode?: string;
  fabric?: string;
  color?: string;
}

export function ColorSwatch({ colorCode, fabric, color }: ColorSwatchProps) {
  return (
    <div className="mt-1 flex items-center gap-1.5">
      {colorCode ? (
        <span
          className="h-2.5 w-2.5 flex-none rounded-full border border-foreground/20"
          style={{ backgroundColor: colorCode }}
          aria-hidden
        />
      ) : null}
      {fabric || color ? (
        <span className="truncate font-body text-[13px] text-muted-foreground">
          {[fabric, color].filter(Boolean).join(" · ")}
        </span>
      ) : (
        <span className="truncate font-body text-[13px] text-muted-foreground">
          <span aria-hidden="true">—</span>
          <span className="sr-only">اطلاعات رنگ ثبت نشده است</span>
        </span>
      )}
    </div>
  );
}

export default function CatalogCard({ model, active = false, onClick, href }: CatalogCardProps) {
  // Install photos (/uploads/...) are preferred but some legacy rows point
  // at files that no longer exist; fall back to the model's main image
  // instead of the generic placeholder.
  const installSrc = mediaUrl(model.install_image);
  const mainSrc = mediaUrl(model.image);
  const [failedInstallForId, setFailedInstallForId] = useState<string | null>(null);
  const showMain = failedInstallForId === model.id && Boolean(mainSrc);
  const thumb = showMain ? mainSrc : installSrc || mainSrc;
  const hasInstallImage = Boolean(installSrc) && !showMain;
  const { isSaved, toggleSave } = useSavedCurtains();
  const isSavedModel = isSaved(model.id, model.color_code || "");

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-right shadow-sm transition-[border-color,box-shadow] duration-300 hover:shadow-md motion-reduce:transition-none",
        active
          ? "border-primary ring-2 ring-primary/40"
          : "border-border/70 hover:border-primary/50",
      )}
    >
      {/* Stretched main action: covers the whole card; the favorite button
          below is a sibling (never nested inside this button). */}
      {href ? (
        <Link
          href={href}
          draggable={false}
          aria-label={`مشاهده مدل ${model.name}`}
          className="absolute inset-0 z-[1] cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        />
      ) : (
        <button
          type="button"
          onClick={onClick}
          aria-pressed={active}
          aria-label={`مشاهده مدل ${model.name}`}
          className="absolute inset-0 z-[1] cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        />
      )}
      <div className="relative aspect-[4/5] overflow-hidden bg-secondary/40">
        {thumb ? (
          <OptimizedImage
            key={showMain ? "main" : "install"}
            src={thumb}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
            onError={() => {
              if (installSrc && mainSrc && mainSrc !== installSrc) {
                setFailedInstallForId(model.id);
              }
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-secondary/30">
            <span className="font-display text-sm text-muted-foreground">{model.code}</span>
          </div>
        )}

        <span className="absolute right-2 top-2 rounded-full border border-foreground/15 bg-background/65 px-2.5 py-1 font-display text-[11px] font-bold text-foreground/85 backdrop-blur">
          {model.code}
        </span>

        {active && (
          <span className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <Check className="h-3.5 w-3.5" aria-hidden />
          </span>
        )}

        <InstallBadge visible={hasInstallImage} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background/70 to-transparent" />
      </div>

      <div className="flex flex-1 flex-col gap-0.5 p-3.5">
        <h3 className="line-clamp-2 font-display text-sm font-bold leading-6 text-foreground sm:text-[0.95rem]">{model.name}</h3>
        <ColorSwatch colorCode={model.color_code} fabric={model.fabric} color={model.color} />
      </div>

      <button
        type="button"
        onClick={() => toggleSave(model)}
        className={cn(
          "absolute left-2 top-2 z-[2] flex h-11 w-11 items-center justify-center rounded-full border border-foreground/20 bg-background/80 backdrop-blur-sm transition-colors",
          isSavedModel
            ? "border-primary bg-primary text-primary-foreground"
            : "text-foreground/70 hover:border-primary/60 hover:bg-primary/5",
        )}
        aria-label={
          isSavedModel
            ? `حذف ${model.name} از علاقه‌مندی‌ها`
            : `ذخیره ${model.name} در علاقه‌مندی‌ها`
        }
        aria-pressed={isSavedModel}
      >
        <Heart className="h-4 w-4" aria-hidden />
      </button>
    </article>
  );
}
