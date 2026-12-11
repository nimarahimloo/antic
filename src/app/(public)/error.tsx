"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ds";
import { reportDiagnosticError } from "@/lib/diagnosticReporter";

// Turbopack reports a stale cached chunk as "module factory is not
// available"; retrying in place re-runs the same cached code and fails
// again, so this case needs a cache reset plus a full navigation.
const STALE_CHUNK_PATTERN =
  /module factory is not available|ChunkLoadError|Loading chunk/i;

async function clearCachedPageCode() {
  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((r) => r.unregister()));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    // Best-effort cleanup; the reload below still runs.
  }
}

export default function PublicError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[public-route]", error);
    reportDiagnosticError(error, "next_route_error");
  }, [error]);

  const isStaleChunkError = STALE_CHUNK_PATTERN.test(error.message);

  const handleRefresh = () => {
    void clearCachedPageCode().finally(() => window.location.reload());
  };

  return (
    <div className="bg-background">
      <section className="ds-section">
        <Container>
          <div className="mx-auto max-w-lg text-center ds-stack-sm">
            <p className="ds-eyebrow">خطا</p>
            <h1 className="ds-display">
              {isStaleChunkError ? "نسخهٔ قدیمی صفحه بارگذاری شده است" : "مشکلی پیش آمد"}
            </h1>
            <p className="ds-lead mx-auto">
              {isStaleChunkError
                ? "بخشی از فایل‌های صفحه به‌روز نیست و این صفحه کامل بارگذاری نشد. صفحه را تازه‌سازی کنید تا نسخهٔ جدید دریافت شود."
                : "بارگذاری این صفحه کامل نشد. می‌توانید دوباره تلاش کنید یا به صفحه اصلی برگردید."}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {isStaleChunkError ? (
                <Button type="button" onClick={handleRefresh}>
                  تازه‌سازی صفحه
                </Button>
              ) : (
                <Button type="button" onClick={retry}>
                  تلاش مجدد
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href="/">بازگشت به خانه</Link>
              </Button>
            </div>
            {error.digest ? (
              <p className="ds-meta mt-4" dir="ltr">
                {error.digest}
              </p>
            ) : null}
          </div>
        </Container>
      </section>
    </div>
  );
}
