"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center" role="alert">
      <h1 className="font-display text-2xl font-bold text-foreground">بارگذاری صفحه با مشکل مواجه شد</h1>
      <p className="mt-3 font-body text-sm leading-7 text-muted-foreground">ارتباط با سرویس موقتاً برقرار نشد. دوباره تلاش کنید.</p>
      {error.digest && <p className="mt-2 text-xs text-muted-foreground">کد پیگیری: {error.digest}</p>}
      <button type="button" onClick={() => reset()} className="btn-gold mt-6">تلاش دوباره</button>
    </main>
  );
}
