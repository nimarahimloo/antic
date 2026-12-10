import { Ruler, Hammer, Palette, ShieldCheck, ArrowLeft } from "lucide-react";
import Link from "next/link";

const ITEMS = [
  {
    icon: Ruler,
    title: "مشاوره و اندازه‌گیری",
    text: "بازدید رایگان در تهران و برآورد دقیق ابعاد",
  },
  {
    icon: Palette,
    title: "انتخاب پارچه",
    text: "نمونه‌های اصل در محل شما، کنار نور و دکوراسیون واقعی",
  },
  {
    icon: Hammer,
    title: "اجرای دقیق",
    text: "نصب توسط تیم آنتیک و کنترل کیفیت در محل",
  },
  {
    icon: ShieldCheck,
    title: "پشتیبانی پس از نصب",
    text: "تنظیم، سرویس و راهنمایی برای نگهداری پرده‌ها",
  },
];

/** Quiet process band under the hero — answers "what happens next?". */
export default function TrustStrip() {
  return (
    <section className="border-b border-border/70 bg-card/25" aria-label="روند همکاری">
      <div className="ds-container py-5 sm:py-6">
        <div className="grid grid-cols-1 gap-x-5 gap-y-0 sm:grid-cols-2 lg:grid-cols-4">
          {ITEMS.map(({ icon: Icon, title, text }, index) => (
            <div
              key={title}
              className="relative flex items-start gap-3 border-b border-border/50 py-4 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0 sm:[&:nth-child(odd)]:border-e sm:[&:nth-child(odd)]:pe-5 lg:border-b-0 lg:border-e lg:pe-5 lg:last:border-e-0"
            >
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/[0.07] text-primary">
                <Icon className="h-[18px] w-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="ds-num text-xs text-primary/60">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="font-display text-sm font-bold leading-6 text-foreground">
                    {title}
                  </p>
                </div>
                <p className="mt-0.5 font-body text-xs leading-6 text-muted-foreground">
                  {text}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-center border-t border-border/50 pt-4 lg:hidden">
          <Link href="/contact" className="ds-arrow-link">
            رزرو مشاوره و بازدید
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
