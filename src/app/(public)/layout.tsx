import Layout from "@/components/Layout";
import ScrollToTop from "@/components/ScrollToTop";

// Keep the shared public layout in automatic rendering mode. Database-backed
// child pages can opt into request-time rendering with connection() or route config;
// pages without dynamic dependencies remain eligible for static prerendering.

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ScrollToTop />
      <Layout>{children}</Layout>
    </>
  );
}