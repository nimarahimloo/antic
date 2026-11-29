"import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
      <p className="font-display text-6xl font-black text-primary">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold text-foreground">صفحه پیدا نشد</h1>
      <p className="mt-3 font-body text-sm text-muted-foreground">نشانی واردشده معتبر نیست یا این صفحه در دسترس نیست.</p>
      <Link href="/" className="btn-gold mt-6">بازگشت به صفحه اصلی</Link>
    </main>
  );
}
