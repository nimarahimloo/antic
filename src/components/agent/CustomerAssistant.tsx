"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { unlockChatSounds } from "@/lib/chatSounds";

const FAB_CLASS =
  "fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] end-4 z-[90] flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition hover:scale-105 active:scale-95 md:bottom-6 md:end-6";

const FloatingBot = dynamic(() => import("@/components/agent/FloatingBot"), {
  ssr: false,
  loading: () => (
    <button
      type="button"
      className={FAB_CLASS}
      aria-label="دستیار آنتیک در حال بارگذاری است"
      aria-busy="true"
      disabled
    >
      <Loader2 className="h-5 w-5 animate-spin" />
    </button>
  ),
});

const STARTERS = [
  "نشیمن روشن و دلباز",
  "اتاق خواب تاریک بلک‌اوت",
  "تفاوت شید و زبرا چیست؟",
  "چه دسته‌هایی دارید؟",
  "قیمت پرده چطور حساب می‌شود؟",
  "مراحل از انتخاب تا نصب چیست؟",
  "نمونه اجرای مشابه نشان بده",
  "چطور از پرده مراقبت کنم؟",
];

export default function CustomerAssistant() {
  const [isOpen, setIsOpen] = useState(false);

  if (isOpen) {
    return (
      <FloatingBot
        initialOpen
        mode="customer"
        agentName="design_consultant"
        storageKey="antic_bot_customer_v7"
        title="دستیار آنتیک"
        subtitle="آنلاین · آماده پاسخ"
        starters={STARTERS}
        accentClass="bg-primary text-primary-foreground"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        unlockChatSounds();
        setIsOpen(true);
      }}
      className={FAB_CLASS}
      aria-label="دستیار آنتیک"
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-20" />
      <Sparkles className="relative h-6 w-6" />
    </button>
  );
}
