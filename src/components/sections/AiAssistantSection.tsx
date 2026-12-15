"use client";

import { useId, useState } from "react";
import { Check, Send, Sparkles } from "lucide-react";

/**
 * Contact-page AI chat section. It does not duplicate the chat UI: submitting
 * a question (or tapping a suggestion) opens the shared customer assistant
 * (`CustomerAssistant`/`FloatingBot`, mounted in the public layout) with the
 * question pre-filled and sent automatically.
 */
const SUGGESTIONS = [
  "برای پذیرایی روشن چه پرده‌ای پیشنهاد می‌دهی؟",
  "بین پرده زبرا و شید کدام برای اتاق خواب بهتر است؟",
  "چطور ابعاد پنجره را اندازه بگیرم؟",
  "برای اتاق کودک چه پارچه‌ای مناسب‌تر است؟",
];

const FEATURES = [
  "پیشنهاد مدل بر اساس فضا، نور و سبک دکوراسیون شما",
  "پاسخ بر پایه کاتالوگ واقعی پرده و اکسسوری آنتیک",
  "راهنمای اندازه‌گیری، انتخاب پارچه و هماهنگی نصب",
];

function openAssistant(prompt?: string) {
  const text = prompt?.trim();
  window.dispatchEvent(
    new CustomEvent<{ prompt?: string }>("antic:assistant:open", {
      detail: text ? { prompt: text } : undefined,
    }),
  );
}

export default function AiAssistantSection() {
  const [question, setQuestion] = useState("");
  const inputId = useId();

  return (
    <section
      id="ai-assistant"
      className="ds-section ds-section--line relative overflow-hidden"
      aria-labelledby="ai-assistant-heading"
    >
      <div
        className="pointer-events-none absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[130px]"
        aria-hidden
      />

      <div className="relative ds-container">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="ds-eyebrow">هوش مصنوعی آنتیک</p>
            <h2 id="ai-assistant-heading" className="ds-display mt-3">
              با <span className="text-gold-gradient">مشاور هوش مصنوعی</span> صحبت کنید
            </h2>
            <p className="ds-lead mt-5">
              نمی‌دانید برای فضای شما کدام پرده مناسب‌تر است؟ سؤالتان را همین‌جا
              بپرسید؛ دستیار آنتیک بر اساس کاتالوگ واقعی سایت، مدل و پارچهٔ مناسب
              را پیشنهاد می‌دهد.
            </p>
            <ul className="mt-8 space-y-3">
              {FEATURES.map((feature) => (
                <li
                  key={feature}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-4 py-3"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="font-body text-sm leading-6 text-foreground/90">{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-border/70 bg-card/80 p-5 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.8)] backdrop-blur sm:p-6">
            <div className="flex items-center gap-3 border-b border-border/60 pb-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
                <Sparkles className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-foreground">مشاور پرده آنتیک</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-body text-xs text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                  آنلاین · آمادهٔ پاسخ
                </p>
              </div>
            </div>

            <div className="py-4">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-secondary/60 px-4 py-3 font-body text-sm leading-7 text-foreground/90">
                سلام! من مشاور پردهٔ آنتیک هستم. بگید پرده برای کدام فضاست و
                نورش چطور است تا دقیق‌ترین مدل را پیشنهاد بدهم.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                openAssistant(question);
              }}
            >
              <label htmlFor={inputId} className="sr-only">
                سؤال شما از دستیار هوش مصنوعی
              </label>
              <div className="flex items-center gap-2 rounded-full border border-border/70 bg-background/70 py-1.5 pe-1.5 ps-4 transition focus-within:border-primary/40">
                <input
                  id={inputId}
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="مثلاً برای پذیرایی روشن چه پرده‌ای پیشنهاد می‌دهید؟"
                  className="min-h-11 min-w-0 flex-1 bg-transparent font-body text-base text-foreground outline-none placeholder:text-muted-foreground/70 sm:text-sm"
                />
                <button
                  type="submit"
                  aria-label="ارسال سؤال به دستیار هوش مصنوعی"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Send className="h-4.5 w-4.5 -scale-x-100" aria-hidden />
                </button>
              </div>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => openAssistant(suggestion)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border/60 bg-background/50 px-3.5 py-1.5 font-body text-xs leading-5 text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <p className="mt-4 font-body text-[11px] leading-5 text-muted-foreground">
              پاسخ‌ها بر اساس کاتالوگ سایت است؛ برای اطلاع از قیمت و ثبت سفارش از
              طریق تماس با ما در ارتباط باشید.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
