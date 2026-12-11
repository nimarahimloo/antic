import { Suspense, type ReactNode } from "react";
import Layout from "@/components/Layout";
import ScrollToTop from "@/components/ScrollToTop";
import { getStories, withTimeout } from "@/lib/server-data";

/**
 * Public shell: Header/Footer via shared Layout.
 * Child pages own their data strategy (ISR / connection / Suspense).
 *
 * Stories are fetched here so the under-header strip renders on the first
 * paint of every non-home page (the homepage rail keeps its own overlay).
 * The fetch is timeout-guarded and degrades to an empty list; the client
 * rail re-fetches on mount either way.
 */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const initialStories = await withTimeout(getStories(), { timeoutMs: 3000 }).catch(() => []);
  return (
    <>
      <Suspense fallback={null}>
        <ScrollToTop />
      </Suspense>
      <Layout initialStories={initialStories}>{children}</Layout>
    </>
  );
}
