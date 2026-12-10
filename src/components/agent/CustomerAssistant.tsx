"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { unlockChatSounds } from "@/lib/chatSounds";

const FloatingBot = dynamic(() => import("@/components/agent/FloatingBot"), {
  ssr: false,
});

const STARTERS = [
  "برای نشیمن چه پرده‌ای پیشنهاد می‌دی؟",
  "تفاوت شید و زبرا چیست؟",
  "قیمت پرده چطور حساب می‌شود؟",
  "مراحل سفارش تا نصب چیست؟",
  "نمونه اجرای مشابه نشون بده",
  "چطور از پرده مراقبت کنم؟",
];

/**
 * The assistant is opened from stable navigation surfaces (header on desktop,
 * bottom tab on mobile) instead of a floating button that covers page content.
 */
export default function CustomerAssistant() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const openAssistant = () => {
      unlockChatSounds();
      setIsOpen(true);
    };
    window.addEventListener("antic:assistant:open", openAssistant);
    return () => window.removeEventListener("antic:assistant:open", openAssistant);
  }, []);

  if (!isOpen) return null;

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
      onClose={() => setIsOpen(false)}
    />
  );
}
