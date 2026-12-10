"use client";

import { RenderTemplateManager } from "@/components/admin/RenderTemplateManager";
import RenderBatchPanel from "@/components/admin/RenderBatchPanel";
import { InstallReferenceManager } from "@/components/admin/InstallReferenceManager";
import { InstallReviewManager } from "@/components/admin/InstallReviewManager";

export default function AdminWindowPage() {
  return (
    <div className="bg-background min-h-dvh">
      <div className="mx-auto max-w-6xl px-5 py-8 lg:px-10 lg:py-12">
        <div className="mb-6 sm:mb-8">
          <h1 className="font-display text-2xl font-black text-foreground">قالب نصب و تنظیمات پنجره</h1>
          <p className="mt-1 font-body text-xs text-muted-foreground">
            قالب‌های رنگ سبز (chroma) برای تولید نمای نصب مدل‌ها، نمونه‌های مرجع نصب و
            بازبینی و تأیید خروجی‌های تولیدشده؛ خروجی تأییدشده در کاتالوگ به مشتریان نمایش داده می‌شود.
          </p>
        </div>

        <RenderTemplateManager />

        <RenderBatchPanel />

        <InstallReferenceManager />

        <InstallReviewManager />
      </div>
    </div>
  );
}
