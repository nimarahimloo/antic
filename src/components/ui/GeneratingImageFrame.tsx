"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface GeneratingImageFrameProps {
  /** Generated image to reveal once ready. */
  src?: string | null;
  alt?: string;
  /** Pulsing dot field while generation (or regeneration) is running. */
  generating?: boolean;
  /** Static dim dots + fallback children (generation failed / nothing yet). */
  failed?: boolean;
  /** Accessible status announced while generating. */
  label?: string;
  /**
   * Overlay mode: transparent background, dots only — for pulsing over an
   * already-rendered image (e.g. install-view regeneration).
   */
  bare?: boolean;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  /** Centered fallback content for the idle/failed state. */
  children?: ReactNode;
}

/**
 * AI image generation placeholder: a field of tiny dots pulses with
 * per-dot phase offsets while the image is being generated (the classic
 * "dot noise" loading of modern AI chat products), then fades/blurs out
 * as the finished image resolves from blur to sharp. Dot color follows
 * `currentColor`, so it adapts to light/dark surfaces automatically.
 * The dot field rebuilds to the container size (ResizeObserver) and is
 * fully disabled under prefers-reduced-motion.
 */
export function GeneratingImageFrame({
  src,
  alt = "",
  generating = false,
  failed = false,
  label = "در حال تولید تصویر",
  bare = false,
  className,
  imgClassName,
  priority = false,
  children,
}: GeneratingImageFrameProps) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const fieldRef = useRef<HTMLSpanElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgFailed = Boolean(src) && failedSrc === src;

  // Build the authentic shimmering dot matrix for this frame's size.
  useEffect(() => {
    const box = boxRef.current;
    const field = fieldRef.current;
    if (!box || !field) return;

    let lastW = -1;
    let lastH = -1;
    const build = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h || (w === lastW && h === lastH)) return;
      lastW = w;
      lastH = h;
      field.innerHTML = "";

      let pitch = 5;
      while ((w / pitch) * (h / pitch) > 3600) pitch += 1;
      const dotSize = pitch <= 6 ? 1.5 : Math.min(2.5, pitch * 0.35);
      const spread = 0.1;
      const phaseMs = 6000;
      const cycle = 1400;
      const cols = Math.max(1, Math.floor(w / pitch));
      const rows = Math.max(1, Math.floor(h / pitch));
      const offX = (w - (cols - 1) * pitch) / 2;
      const offY = (h - (rows - 1) * pitch) / 2;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const dot = document.createElement("i");
          dot.style.left = `${offX + col * pitch}px`;
          dot.style.top = `${offY + row * pitch}px`;
          dot.style.width = `${dotSize}px`;
          dot.style.height = `${dotSize}px`;
          dot.style.marginLeft = `${-dotSize / 2}px`;
          dot.style.marginTop = `${-dotSize / 2}px`;
          const k = 1 - spread + Math.random() * spread * 2;
          const offset = Math.random() * phaseMs;
          dot.style.setProperty("--k", k.toFixed(3));
          dot.style.setProperty("--delay", `${Math.round(-offset)}ms`);
          const frac = (offset % (cycle * k)) / (cycle * k);
          dot.style.setProperty(
            "--v",
            (0.5 - 0.5 * Math.cos(frac * Math.PI * 2)).toFixed(3),
          );
          field.appendChild(dot);
        }
      }
    };

    build();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(build);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Reveal transition: the image fades/blurs in on the next frame after it
  // becomes available; a new src re-arms the transition (render-adjust
  // pattern, so no effect-driven reset is needed).
  const [prevSrc, setPrevSrc] = useState(src);
  if (src !== prevSrc) {
    setPrevSrc(src);
    if (revealed) setRevealed(false);
  }
  useEffect(() => {
    if (generating || !src || imgFailed) return;
    const id = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(id);
  }, [src, generating, imgFailed]);

  const showFallback = !generating && (failed || imgFailed || !src);

  return (
    <span
      ref={boxRef}
      role={generating ? "status" : undefined}
      aria-label={generating ? label : undefined}
      className={cn(
        "relative block overflow-hidden text-muted-foreground",
        !bare && "rounded-xl bg-secondary/25",
        className,
      )}
    >
      <style>{`
        .gip-field {
          position: absolute;
          inset: 0;
          pointer-events: none;
          transition: opacity 650ms cubic-bezier(0.22, 1, 0.36, 1), filter 650ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .gip-field i {
          position: absolute;
          border-radius: 9999px;
          background: color-mix(in srgb, currentColor 50%, transparent);
          opacity: calc(1 * var(--v, 1));
          transform: scale(var(--v, 1));
        }
        .gip-generating .gip-field i {
          animation: gip-pulse calc(1400ms * var(--k, 1)) ease-in-out var(--delay, 0ms) infinite;
        }
        @keyframes gip-pulse {
          0%, 100% { opacity: 0; transform: scale(0); }
          50% { opacity: 1; transform: scale(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .gip-generating .gip-field i { animation: none; }
        }
      `}</style>

      <span
        ref={fieldRef}
        aria-hidden="true"
        className={cn(
          "gip-field z-10",
          generating && "gip-generating",
          !generating && src && !imgFailed ? "opacity-0 blur-[3px]" : !generating && "opacity-50",
        )}
      />

      {src && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element -- generated previews are blob/public URLs; reveal timing is frame-controlled
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          onError={() => setFailedSrc(src)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-[opacity,filter] [transition-duration:650ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            generating
              ? "opacity-60 blur-[1.5px]"
              : revealed
                ? "opacity-100 blur-0"
                : "opacity-0 blur-[3px]",
            imgClassName,
          )}
        />
      ) : null}

      {showFallback && children ? (
        <span className="absolute inset-0 z-10 grid place-items-center">{children}</span>
      ) : null}
    </span>
  );
}
