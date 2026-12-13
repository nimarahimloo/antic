"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { unlockChatSounds } from "@/lib/chatSounds";

const FloatingBot = dynamic(() => import("@/components/agent/FloatingBot"), {
  ssr: false,
});

/**
 * The assistant is opened from stable navigation surfaces (header on desktop,
 * bottom tab on mobile) instead of a floating button that covers page content.
 */
export default function CustomerAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | undefined>(undefined);

  useEffect(() => {
    const openAssistant = (event: Event) => {
      unlockChatSounds();
      // Homepage AI section dispatches the event with a typed question in
      // `detail`; the header/bottom-tab buttons dispatch it without one.
      const detail = (event as CustomEvent<{ prompt?: string }>).detail;
      const prompt = detail?.prompt?.trim();
      setPendingPrompt(prompt ? prompt : undefined);
      setIsOpen(true);
    };
    window.addEventListener("antic:assistant:open", openAssistant);
    return () => window.removeEventListener("antic:assistant:open", openAssistant);
  }, []);

  if (!isOpen) return null;

  return (
    <FloatingBot
      initialOpen
      initialInput={pendingPrompt}
      autoSendInitial={Boolean(pendingPrompt)}
      mode="customer"
      agentName="design_consultant"
      storageKey="antic_bot_customer_v8"
      title="مشاور پرده آنتیک"
      subtitle="آنلاین · راهنمای انتخاب پرده"
      accentClass="bg-primary text-primary-foreground"
      onClose={() => {
        setIsOpen(false);
        setPendingPrompt(undefined);
      }}
    />
  );
}
