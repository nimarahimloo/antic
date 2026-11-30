import type { ReactNode } from "react";

// Authentication and authorization pages must never enter a shared cache.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function AuthRouteLayout({ children }: { children: ReactNode }) {
  return children;
}
