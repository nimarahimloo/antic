import Link from "next/link";
import { ArrowLeft, Home, LayoutGrid } from "lucide-react";
import Layout from "@/components/Layout";

export default function NotFound() {
  return (
    <Layout>
      <section className="ds-container flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
        <p className="ds-eyebrow">خطای ۴۰۴</p>
        <p className="font-display text-[clamp(4.5rem,14vw,9rem)] font-black leading-none text-gold-gradient">
          404
        </p>
        <h1 className="ds-display mt-4">صفحه پیدا نشد</h1>
        <p className="ds-lead mx-auto mt-4">
          نشانی واردشده معتبر نیست یا این صفحه جابه‌جا شده است. از این‌جا مسیرتان را ادامه دهید.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="ds-btn ds-btn--primary">
            <Home className="h-4 w-4" aria-hidden />
            بازگشت به خانه
          </Link>
          <Link href="/catalog" className="ds-btn ds-btn--outline">
            <LayoutGrid className="h-4 w-4" aria-hidden />
            مرور کاتالوگ
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </Layout>
  );
}
