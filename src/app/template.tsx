"use client";

import { PageTransition } from "@/components/motion/PageTransition";

/**
 * Next.js App Router template re-renders on navigation.
 * Used for consistent, site-wide page transitions.
 */
export default function RootTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
