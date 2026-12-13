"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { ArrowLeft, ChevronRight, ChevronLeft, Pause, Play } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useMounted } from "@/hooks/useMounted";
import { HeroImage } from "@/components/ui/image";

const FALLBACK_SLIDES = [
  {
    space: "پذیرایی",
    title: "فضای پذیرایی",
    subtitle: "پرده‌های شیک برای فضای پذیرایی",
    image: "/images/migrated/2be489b62_generated_image.png",
  },
  {
    space: "آشپزخانه",
    title: "آشپزخانه",
    subtitle: "کنترل نور و هماهنگی با دکوراسیون آشپزخانه",
    image: "/images/migrated/e29f4aed1_generated_image.png",
  },
  {
    space: "اتاق خواب",
    title: "اتاق خواب",
    subtitle: "حریم خصوصی و آرامش برای اتاق خواب",
    image: "/images/migrated/58350d5ba_generated_image.png",
  },
  {
    space: "فضاهای ویژه",
    title: "فضاهای ویژه",
    subtitle: "راهکار اختصاصی برای فضاهای خاص",
    image: "/images/migrated/7480c6599_generated_image.png",
  },
];

type HeroSlide = { space: string; title: string; subtitle: string; image: string };

/** Hero title with the last word in antique-gold gradient (rest in bone). */
function renderHeroTitle(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return <span className="text-gold-gradient">{title}</span>;
  }
  return (
    <>
      {words.slice(0, -1).join(" ")} <span className="text-gold-gradient">{words[words.length - 1]}</span>
    </>
  );
}

export default function HeroSlider({ initialSlides = [] }: { initialSlides?: HeroSlide[] }) {
  const { appPublicSettings } = useAuth();
  const reduceMotion = useReducedMotionSafe();
  // Settings-driven slides apply only after mount: the first client render
  // must match the server HTML (initialSlides / fallback), otherwise a fast
  // settings response can change the hero text mid-hydration.
  const mounted = useMounted();
  const slides = useMemo(() => {
    const configured = mounted
      ? appPublicSettings?.public_settings?.hero_slides || appPublicSettings?.public_settings?.heroSlides
      : undefined;
    const source = Array.isArray(configured) && configured.length ? configured : initialSlides;

    if (source.length) {
      const normalized = source
        .map((s) => ({
          space: String(s.space || s.title || ""),
          title: String(s.title || s.space || ""),
          subtitle: String(s.subtitle || ""),
          image: String(s.image || "").trim(),
        }))
        .filter((s) => s.image);
      if (normalized.length) return normalized;
    }
    return FALLBACK_SLIDES;
  }, [appPublicSettings, initialSlides, mounted]);

  const [selection, setSelection] = useState({ slideCount: slides.length, index: 0 });
  const [direction, setDirection] = useState(1);
  const [animated, setAnimated] = useState(false);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const index = selection.slideCount === slides.length ? selection.index : 0;
  const autoplayPaused = Boolean(isManuallyPaused || isHovered || isFocusWithin || reduceMotion || isCoarsePointer);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(pointer: coarse)");
    const updateCoarsePointer = () => setIsCoarsePointer(mediaQuery.matches);
    updateCoarsePointer();
    mediaQuery.addEventListener("change", updateCoarsePointer);
    return () => mediaQuery.removeEventListener("change", updateCoarsePointer);
  }, []);

  const paginate = useCallback(
    (dir: number) => {
      setAnimated(true);
      setDirection(dir);
      setSelection({
        slideCount: slides.length,
        index: (index + dir + slides.length) % slides.length,
      });
    },
    [index, slides.length]
  );

  useEffect(() => {
    if (slides.length < 2 || autoplayPaused) return;
    const timer = setInterval(() => {
      setAnimated(true);
      setDirection(1);
      setSelection((prev) => {
        const currentIndex = prev.slideCount === slides.length ? prev.index : 0;
        return {
          slideCount: slides.length,
          index: (currentIndex + 1) % slides.length,
        };
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [autoplayPaused, slides.length]);

  const slide = slides[index] || slides[0];
  const swipeStartX = useRef<number | null>(null);

  const onSwipeStart = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a, button, input, textarea, select")) return;
    swipeStartX.current = e.clientX;
  };
  const onSwipeEnd = (e: React.PointerEvent) => {
    if (swipeStartX.current === null) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) < 50) return;
    paginate(dx < 0 ? 1 : -1);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="اسلایدهای معرفی فضای پرده"
      className="relative h-[clamp(31rem,78svh,48rem)] w-full overflow-hidden bg-background [touch-action:pan-y] lg:h-[calc(100svh-var(--ds-header-h))]"
      onPointerDown={onSwipeStart}
      onPointerUp={onSwipeEnd}
      onPointerCancel={() => {
        swipeStartX.current = null;
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocusWithin(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocusWithin(false);
      }}
    >
      <h1 className="sr-only">پرده آنتیک — کاتالوگ پرده و اکسسوری</h1>
      <AnimatePresence mode="wait" custom={direction} initial={false}>
        <motion.div
          key={index}
          custom={direction}
          initial={mounted && !reduceMotion ? { opacity: 0, scale: 1.05 } : false}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0"
        >
          <HeroImage src={slide.image} alt="" priority quality={80} />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/60 via-transparent to-background/60" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-5 text-center">
        <motion.div
          key={`text-${index}`}
          initial={animated ? { opacity: 0, y: 24 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.9, delay: reduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl"
        >
          <h2 className="font-display text-5xl font-black leading-[1.25] text-foreground lg:text-7xl">
            {renderHeroTitle(slide.title)}
          </h2>
          <p className="mx-auto mt-6 max-w-md font-body text-sm font-medium leading-8 text-foreground/90 lg:text-lg">
            {slide.subtitle}
          </p>
        </motion.div>
      </div>

      <motion.div
        key={`cta-${index}`}
        initial={animated ? { opacity: 0, y: 16 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.8, delay: reduceMotion ? 0 : 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="absolute bottom-[calc(8rem+env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 lg:bottom-28"
      >
        <Link href="/projects" className="btn-gold">
          نمونه‌های اجرا شده
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>
      </motion.div>

      {slides.length > 1 && (
        <>
          {mounted && !reduceMotion && !isCoarsePointer ? (
            <button
              type="button"
              onClick={() => setIsManuallyPaused((paused) => !paused)}
              aria-label={isManuallyPaused ? "ادامه پخش خودکار اسلایدها" : "توقف پخش خودکار اسلایدها"}
              aria-pressed={isManuallyPaused}
              className="absolute bottom-[calc(5rem+env(safe-area-inset-bottom))] end-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-secondary/60 bg-background/70 text-foreground backdrop-blur lg:bottom-8 lg:end-8"
            >
              {isManuallyPaused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => paginate(-1)}
            className="absolute end-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-secondary/60 bg-background/70 text-foreground backdrop-blur md:end-8"
            aria-label="اسلاید قبلی"
          >
            <ChevronRight className="h-5 w-5 rotate-180" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => paginate(1)}
            className="absolute start-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-secondary/60 bg-background/70 text-foreground backdrop-blur md:start-8"
            aria-label="اسلاید بعدی"
          >
            <ChevronLeft className="h-5 w-5 rotate-180" aria-hidden />
          </button>

          <div className="absolute bottom-[calc(5rem+env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 gap-2 lg:bottom-8">
            {slides.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setAnimated(true);
                  setDirection(i > index ? 1 : -1);
                  setSelection({ slideCount: slides.length, index: i });
                }}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center"
                aria-label={`اسلاید ${i + 1} از ${slides.length}: ${s.title}`}
                aria-current={i === index ? "true" : undefined}
              >
                <span
                  aria-hidden
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? "w-8 bg-primary" : "w-2 bg-secondary"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
