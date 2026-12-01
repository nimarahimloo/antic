import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

/** Evaluate only inside effects/event handlers — never at module load or during SSR render. */
export function isIframe(): boolean {
  return typeof window !== "undefined" && window.self !== window.top;
}
