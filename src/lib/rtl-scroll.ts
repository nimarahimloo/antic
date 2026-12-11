/**
 * Horizontal rail helpers for RTL-first carousels (document dir=rtl).
 */

export function isElementRtl(el: HTMLElement): boolean {
  return getComputedStyle(el).direction === "rtl";
}

/** +1 = next in reading order, -1 = previous */
export function scrollRailBy(el: HTMLElement, dir: 1 | -1, step: number, smooth = true) {
  const rtl = isElementRtl(el);
  const delta = (rtl ? -dir : dir) * step;
  el.scrollBy({ left: delta, behavior: smooth ? "smooth" : "auto" });
}

/**
 * Continuous autoplay. Advances toward the end of the reading order, then
 * wraps back to the start.
 *
 * Modern RTL engines (Chromium, Firefox, Safari) expose negative scrollLeft:
 * 0 is the start (right edge) and -max is the end (left edge).
 */
export function autoplayRailStep(el: HTMLElement, px: number, smooth = true) {
  const max = el.scrollWidth - el.clientWidth;
  if (max <= 4) return;

  const behavior: ScrollBehavior = smooth ? "smooth" : "auto";

  if (!isElementRtl(el)) {
    if (el.scrollLeft >= max - 2) {
      el.scrollTo({ left: 0, behavior });
    } else {
      el.scrollTo({ left: Math.min(el.scrollLeft + px, max), behavior });
    }
    return;
  }

  if (el.scrollLeft <= -(max - 2)) {
    el.scrollTo({ left: 0, behavior });
  } else {
    el.scrollTo({ left: Math.max(el.scrollLeft - px, -max), behavior });
  }
}
