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
      <body style={{ minHeight: "100vh", margin: 0, display: "grid", placeItems: "center", background: "#111", color: "#f7f4ed", fontFamily: "sans-serif" }}>
        <main style={{ maxWidth: 480, padding: 32, textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>خطای غیرمنتظره‌ای رخ داد</h1>
          <p style={{ lineHeight: 1.8, color: "#c8c3b7" }}>گزارش خطا به‌صورت خودکار ثبت شد. می‌توانید دوباره بارگذاری را امتحان کنید.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ marginTop: 16, padding: "10px 20px", border: 0, borderRadius: 8, cursor: "pointer", fontSize: 15 }}
          >
            تلاش دوباره
          </button>
        </main>
      </body>
    </html>
  );
}
