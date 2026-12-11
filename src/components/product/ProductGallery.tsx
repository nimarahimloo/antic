"use client";

import { useRef, useState, useEffect } from "react";
import { ZoomIn, X, ChevronLeft, ChevronRight } from "lucide-react";
import { mediaKey } from "@/lib/storeImage";
import { OptimizedImage } from "@/components/ui/image";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ImageItem {
  url: string;
  altText?: string;
}

interface ProductGalleryProps {
  images: ImageItem[];
  focusUrl: string | null | undefined;
  productName: string;
  /** "square" for product shots, "wide" (16/9) for project photography. */
  aspect?: "square" | "wide";
}

export default function ProductGallery({ images, focusUrl, productName, aspect = "square" }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const [hovering, setHovering] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lightboxThumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const thumbRailRef = useRef<HTMLDivElement | null>(null);
  const lightboxRailRef = useRef<HTMLDivElement | null>(null);

  // Keep the active thumbnail centered inside its own rail. Scrolling the
  // rail directly (instead of scrollIntoView) avoids jumping the whole page
  // down when the gallery is first rendered above the fold.
  useEffect(() => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    const centerThumb = (
      rail: HTMLDivElement | null,
      thumb: HTMLButtonElement | null,
    ) => {
      if (!rail || !thumb) return;
      const railRect = rail.getBoundingClientRect();
      const thumbRect = thumb.getBoundingClientRect();
      const delta =
        thumbRect.left + thumbRect.width / 2 - (railRect.left + railRect.width / 2);
      if (Math.abs(delta) < 1) return;
      rail.scrollTo({ left: rail.scrollLeft + delta, behavior });
    };
    centerThumb(thumbRailRef.current, thumbRefs.current[activeIndex]);
    centerThumb(lightboxRailRef.current, lightboxThumbRefs.current[activeIndex]);
  }, [activeIndex]);

  useEffect(() => {
    if (!focusUrl || images.length === 0) return;
    const idx = images.findIndex((img) => mediaKey(img.url) === mediaKey(focusUrl));
    if (idx >= 0) {
      (async () => {
        setActiveIndex(idx);
      })();
    }
  }, [focusUrl, images]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      // RTL: ArrowRight goes next (right), ArrowLeft goes previous (left)
      if (e.key === "ArrowRight") setActiveIndex((i) => (i + 1) % images.length);
      if (e.key === "ArrowLeft") setActiveIndex((i) => (i - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, images.length]);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-2xl border border-secondary/60 bg-card font-body text-sm text-muted-foreground">
        بدون تصویر
      </div>
    );
  }

  const current = images[Math.min(activeIndex, images.length - 1)];
  const go = (delta: number) => setActiveIndex((i) => (i + delta + images.length) % images.length);

  const onMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setOrigin({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <Dialog open={lightbox} onOpenChange={setLightbox}>
    <>
      <div className="flex flex-col gap-3">
        <div className="relative w-full">
          <DialogTrigger asChild>
            <button
              type="button"
              className={cn(
                "relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-secondary/60 bg-card p-0 text-right",
                aspect === "wide" ? "aspect-[16/10] sm:aspect-[16/9]" : "aspect-square",
              )}
              onMouseEnter={() => setHovering(true)}
              onMouseLeave={() => setHovering(false)}
              onMouseMove={onMove}
              aria-label={`بزرگ‌نمایی تصویر ${productName}`}
              aria-haspopup="dialog"
            >
            <OptimizedImage
              src={current.url}
              alt={current.altText || productName}
              fill
              sizes={aspect === "wide" ? "(max-width: 1024px) 100vw, 760px" : "(max-width: 1024px) 100vw, 500px"}
              className={cn(
                "object-cover transition-transform duration-150",
                hovering ? "motion-safe:scale-[1.9]" : "scale-100"
              )}
              style={hovering ? { transformOrigin: `${origin.x}% ${origin.y}%` } : undefined}
              priority
              quality={90}
            />
            {images.length > 1 ? (
              <span className="pointer-events-none absolute top-3 start-3 rounded-full bg-background/70 px-2.5 py-1 font-body text-[11px] text-foreground backdrop-blur-md">
                {(activeIndex + 1).toLocaleString("fa-IR")} از {images.length.toLocaleString("fa-IR")}
              </span>
            ) : null}
            <span className="pointer-events-none absolute bottom-3 end-3 flex items-center gap-1.5 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur-md">
              <ZoomIn className="h-3.5 w-3.5 text-primary" aria-hidden />
              <span className="font-body text-xs text-foreground">برای بزرگ‌نمایی لمس کنید</span>
            </span>
            </button>
          </DialogTrigger>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="تصویر قبلی"
                className="absolute top-1/2 start-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur-md transition-colors hover:bg-primary hover:text-primary-foreground lg:hidden"
              >
                <ChevronRight className="h-5 w-5 rotate-180" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="تصویر بعدی"
                className="absolute top-1/2 end-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur-md transition-colors hover:bg-primary hover:text-primary-foreground lg:hidden"
              >
                <ChevronLeft className="h-5 w-5 rotate-180" aria-hidden />
              </button>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div ref={thumbRailRef} className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar sm:gap-3">
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                ref={(el) => {
                  thumbRefs.current[i] = el;
                }}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={`نمایش تصویر ${i + 1}`}
                aria-current={activeIndex === i ? "true" : undefined}
                className={`relative aspect-square w-16 shrink-0 overflow-hidden rounded-xl border transition-all sm:w-20 ${
                  activeIndex === i
                    ? "border-primary ring-2 ring-primary/40"
                    : "border-secondary/60 hover:border-primary/60"
                }`}
              >
                <OptimizedImage src={img.url} alt={img.altText || ""} fill className="object-cover" sizes="64px" />
              </button>
            ))}
          </div>
        )}
      </div>

        <DialogContent
          showCloseButton={false}
          aria-modal="true"
          aria-describedby={undefined}
          className="!fixed !inset-0 !left-0 !top-0 !flex !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !flex-col !items-center !justify-center !gap-0 !overflow-hidden !rounded-none !border-0 !bg-black/95 !p-4 sm:!rounded-none"
          onClick={() => setLightbox(false)}
        >
          <DialogTitle className="sr-only">گالری تصاویر {productName}</DialogTitle>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightbox(false);
            }}
            aria-label="بستن گالری"
            className="absolute top-5 end-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-secondary/60 text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            aria-label="تصویر قبلی"
            className="absolute top-1/2 start-4 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-secondary/60 text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <ChevronRight className="h-6 w-6 rotate-180" aria-hidden />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            aria-label="تصویر بعدی"
            className="absolute top-1/2 end-4 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-secondary/60 text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <ChevronLeft className="h-6 w-6 rotate-180" aria-hidden />
          </button>

          <div className="relative min-h-0 w-full max-w-5xl flex-1" onClick={(e) => e.stopPropagation()}>
            <OptimizedImage
              src={current.url}
              alt={current.altText || productName}
              fill
              sizes="(max-width: 768px) 100vw, 1024px"
              className="rounded-xl object-contain"
              priority
              quality={90}
            />
          </div>

          <p className="mt-3 font-body text-xs text-white/80" aria-live="polite">
            تصویر {activeIndex + 1} از {images.length}
          </p>

          <div ref={lightboxRailRef} className="mt-2 flex w-full max-w-full justify-center gap-2 overflow-x-auto no-scrollbar" onClick={(e) => e.stopPropagation()}>
            {images.map((img, i) => (
              <button
                key={i}
                ref={(el) => {
                  lightboxThumbRefs.current[i] = el;
                }}
                type="button"
                onClick={() => setActiveIndex(i)}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition-opacity ${
                  activeIndex === i ? "border-primary opacity-100" : "border-transparent opacity-60 hover:opacity-90"
                }`}
                aria-label={`تصویر ${i + 1}`}
                aria-current={activeIndex === i ? "true" : undefined}
              >
                <OptimizedImage src={img.url} alt="" fill className="object-cover" sizes="56px" />
              </button>
            ))}
          </div>
        </DialogContent>
    </>
    </Dialog>
  );
}
