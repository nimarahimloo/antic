"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportDiagnosticError } from "@/lib/diagnosticReporter";

export default function ProjectDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[project-detail-error]", error);
    reportDiagnosticError(error, "next_route_error");
  }, [error]);

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-5 py-16 text-center">
      <h1 className="font-display text-xl font-bold text-foreground">خطا در صفحه پروژه</h1>
      <p className="max-w-md font-body text-sm text-muted-foreground">
        بارگذاری این نمونه اجرا با مشکل مواجه شد.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-primary px-5 py-2 font-display text-sm font-bold text-primary-foreground"
        >
          تلاش مجدد
        </button>
        <Link
          href="/projects"
          className="rounded-full border border-secondary px-5 py-2 font-display text-sm font-bold"
        >
          نمونه‌های اجرا
        </Link>
      </div>
    </div>
  );
}
