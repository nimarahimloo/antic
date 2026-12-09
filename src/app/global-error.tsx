"use client";

import { useEffect } from "react";
import { reportDiagnosticError } from "@/lib/diagnosticReporter";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    reportDiagnosticError(error, "next_global_error");
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body style={{ minHeight: "100vh", margin: 0, display: "grid", placeItems: "center", background: "hsl(var(--background))", color: "hsl(var(--foreground))", fontFamily: "var(--font-body)" }}>
        <main style={{ maxWidth: 480, padding: 32, textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>خطای غیرمنتظره‌ای رخ داد</h1>
          <p style={{ lineHeight: 1.8, color: "hsl(var(--muted-foreground))" }}>گزارش خطا به‌صورت خودکار ثبت شد. می‌توانید دوباره بارگذاری را امتحان کنید.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ marginTop: 16, padding: "10px 20px", border: 0, borderRadius: "var(--radius)", cursor: "pointer", fontSize: 15, background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            تلاش دوباره
          </button>
        </main>
      </body>
    </html>
  );
}
