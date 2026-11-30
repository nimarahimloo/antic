import { Suspense, type ReactNode } from "react";
import Layout from "@/components/Layout";
import ScrollToTop from "@/components/ScrollToTop";

/**
 * Public shell: Header/Footer via shared Layout.
 * Child pages own their data strategy (ISR / connection / Suspense).
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <ScrollToTop />
      </Suspense>
      <Layout>{children}</Layout>
    </>
  );
}
