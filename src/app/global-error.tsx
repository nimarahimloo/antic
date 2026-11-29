"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global-error]", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body>
        <main style={{ minHeight: "100vh", display: "grid", placeContent: "center", padding: "2rem", textAlign: "center", fontFamily: "sans-serif" }}>
          <h1>خطای غیرمنتظره رخ داد</h1>
          <p>لطفاً دوباره تلاش کنید.</p>
          <button type="button" onClick={() => reset()} style={{ padding: "0.75rem 1.25rem", cursor: "pointer" }}>تلاش دوباره</button>
        </main>
      </body>
    </html>
  );
}
