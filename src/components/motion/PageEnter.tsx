import type { ReactNode } from "react";

/**
 * Page transition wrapper. Intentionally deterministic (no client-only
 * state) so the server and first client render always match — the CSS
 * animation in motion.css is reduced-motion safe.
 */
export function PageEnter({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
