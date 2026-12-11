"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportDiagnosticError } from "@/lib/diagnosticReporter";

export default function AboutError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[about-error]", error);
    reportDiagnosticError(error, "next_route_error");
  }, [error]);

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-5 py-16 text-center">
      <h1 className="font-display text-xl font-bold text-foreground">خطا در صفحه درباره ما</h1>
      <p className="max-w-md font-body text-sm text-muted-foreground">
        بارگذاری این صفحه انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-primary px-5 py-2 font-display text-sm font-bold text-primary-foreground"
        >
          دوباره تلاش کنید
        </button>
        <Link
          href="/"
          className="rounded-full border border-secondary px-5 py-2 font-display text-sm font-bold"
        >
          بازگشت به خانه
        </Link>
      </div>
    </div>
  );
}
