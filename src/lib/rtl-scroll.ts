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
 * Continuous autoplay. Advances toward the end of the reading order, then wraps.
 */
export function autoplayRailStep(el: HTMLElement, px: number) {
  const max = el.scrollWidth - el.clientWidth;
  if (max <= 4) return;

  const rtl = isElementRtl(el);
  const before = el.scrollLeft;

  if (!rtl) {
    if (before >= max - 2) el.scrollLeft = 0;
    else el.scrollLeft = before + px;
    return;
  }

  // RTL: try decreasing scrollLeft first (common in Chromium with dir=rtl).
  el.scrollLeft = before - px;
  if (el.scrollLeft !== before) {
    if (el.scrollLeft <= 1) el.scrollLeft = max;
    return;
  }

  // Fallback engines that grow scrollLeft in RTL
  el.scrollLeft = before + px;
  if (el.scrollLeft >= max - 2) el.scrollLeft = 0;
}
