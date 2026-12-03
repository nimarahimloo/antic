"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ds";
import { reportDiagnosticError } from "@/lib/diagnosticReporter";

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

  return (
    <div className="bg-background">
      <section className="ds-section">
        <Container>
          <div className="mx-auto max-w-lg text-center ds-stack-sm">
            <p className="ds-eyebrow">خطا</p>
            <h1 className="ds-display">مشکلی پیش آمد</h1>
            <p className="ds-lead mx-auto">
              بارگذاری این صفحه کامل نشد. می‌توانید دوباره تلاش کنید یا به صفحه اصلی برگردید.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button type="button" onClick={retry}>
                تلاش مجدد
              </Button>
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
