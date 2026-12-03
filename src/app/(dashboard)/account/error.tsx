"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportDiagnosticError } from "@/lib/diagnosticReporter";

export default function AccountError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[account-error]", error);
    reportDiagnosticError(error, "next_route_error");
  }, [error]);

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-5 py-16 text-center">
      <h1 className="font-display text-xl font-bold text-foreground">خطا در حساب کاربری</h1>
      <p className="max-w-md font-body text-sm text-muted-foreground">
        بارگذاری این بخش با مشکل مواجه شد.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-primary px-5 py-2 font-display text-sm font-bold text-primary-foreground"
        >
          تلاش مجدد
        </button>
        <Link
          href="/account"
          className="rounded-full border border-secondary px-5 py-2 font-display text-sm font-bold"
        >
          حساب من
        </Link>
      </div>
    </div>
  );
}
