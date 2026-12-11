"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import { Bot, Check, Copy, ExternalLink, User } from "lucide-react";
import { Message } from "@/components/agent/FloatingBot";
import { OptimizedImage } from "@/components/ui/image";
import { openConsultationModal } from "@/components/consultation/ConsultationModal";

function InternalLink({ href, children, onNavigate }: { href: string | undefined; children: React.ReactNode; onNavigate?: () => void }) {
  if (!href) return <span>{children}</span>;
  if (href.startsWith("http") || href.startsWith("//")) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-0.5 font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {children}
        <ExternalLink className="h-3 w-3" aria-hidden />
        <span className="sr-only">(لینک خارجی، در پنجره جدید باز می‌شود)</span>
      </a>
    );
  }
  if (href.startsWith("tel:") || href.startsWith("mailto:")) {
    return (
      <a href={href} className="font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} onClick={() => onNavigate?.()} className="font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {children}
    </Link>
  );
}

function ModelCards({ items, onNavigate }: { items: Array<{ id: string; href?: string; image?: string; title: string; subtitle?: string }>; onNavigate?: () => void }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2.5 grid grid-cols-2 gap-2" dir="rtl">
      {items.map((it) => {
        const card = (
          <>
            <div className="relative aspect-[4/3] overflow-hidden bg-secondary/30">
              {it.image ? (
                <OptimizedImage
                  src={it.image}
                  alt=""
                  fill
                  className="object-cover transition duration-300 group-hover:scale-105 motion-reduce:transition-none"
                  sizes="50vw"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  بدون تصویر
                </div>
              )}
            </div>
            <div className="p-2">
              <p className="line-clamp-1 font-display text-xs font-bold text-foreground">{it.title}</p>
              {it.subtitle && (
                <p className="mt-0.5 line-clamp-1 font-body text-xs text-muted-foreground">{it.subtitle}</p>
              )}
            </div>
          </>
        );
        const cardClass =
          "group overflow-hidden rounded-xl border border-secondary/60 bg-background/80 shadow-sm";
        // Cards without a destination are not links — never render a dead "#" link.
        if (!it.href) {
          return (
            <div key={it.id || it.title} className={cardClass}>
              {card}
            </div>
          );
        }
        return (
          <Link
            key={it.id || it.href}
            href={it.href}
            onClick={() => onNavigate?.()}
            className={`${cardClass} transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
          >
            {card}
          </Link>
        );
      })}
    </div>
  );
}

function LinkButtons({ items, onNavigate }: { items: Array<{ label: string; href?: string }>; onNavigate?: () => void }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5" dir="rtl">
      {items.map((it, i) => {
        const inner = (
          <span
            className={`inline-flex min-h-[2.75rem] items-center gap-1 rounded-full border border-primary/35 bg-primary/5 px-4 py-2 font-body text-xs font-bold text-primary ${
              it.href
                ? "transition hover:bg-primary/15 active:scale-95 motion-reduce:transition-none"
                : "cursor-default"
            }`}
          >
            {it.label}
          </span>
        );
        const focusClass =
          "inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
        if (!it.href) {
          return (
            <span key={i} className="inline-flex">
              {inner}
            </span>
          );
        }
        if (it.href.startsWith("http")) {
          return (
            <a key={i} href={it.href} target="_blank" rel="noreferrer" className={focusClass} aria-label={`${it.label} (لینک خارجی)`}>
              {inner}
            </a>
          );
        }
        if (it.href.startsWith("tel:") || it.href.startsWith("mailto:")) {
          return (
            <a key={i} href={it.href} className={focusClass} aria-label={it.label}>
              {inner}
            </a>
          );
        }
        if (it.href === "/contact") {
          return (
            <button
              key={i}
              type="button"
              className={focusClass}
              aria-label={it.label}
              onClick={() => {
                openConsultationModal();
                onNavigate?.();
              }}
            >
              {inner}
            </button>
          );
        }
        return (
          <Link key={i} href={it.href} onClick={() => onNavigate?.()} className={focusClass}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

function QuickReplies({ items, onPick }: { items: Array<{ label: string; message: string }>; onPick: (msg: string) => void }) {
  if (!items?.length || !onPick) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" dir="rtl">
      {items.map((item, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onPick(item.message || item.label)}
          className="min-h-[2.75rem] rounded-full border border-primary/40 bg-card px-4 py-2 font-body text-xs font-medium text-primary shadow-sm transition hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98] motion-reduce:transition-none"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Blocks({ blocks, onQuickReply, onlyQuick, onNavigate }: { blocks: Array<{ type: string; items: unknown[] }>; onQuickReply: (msg: string) => void; onlyQuick: boolean; onNavigate?: () => void }) {
  if (!blocks?.length) return null;
  const list = onlyQuick
    ? blocks.filter((b) => b.type === "quick_replies")
    : blocks.filter((b) => b.type !== "quick_replies");
  return (
    <div>
      {list.map((b, i) => {
        if (b.type === "model_cards")
          return <ModelCards key={`c-${i}`} items={b.items as Array<{ id: string; href?: string; image?: string; title: string; subtitle?: string }>} onNavigate={onNavigate} />;
        if (b.type === "link_buttons")
          return <LinkButtons key={`l-${i}`} items={b.items as Array<{ label: string; href?: string }>} onNavigate={onNavigate} />;
        if (b.type === "quick_replies")
          return <QuickReplies key={`q-${i}`} items={b.items as Array<{ label: string; message: string }>} onPick={onQuickReply} />;
        return null;
      })}
    </div>
  );
}

function MarkdownBody({ content, onNavigate }: { content: string; onNavigate?: () => void }) {
  return (
    <div
      dir="rtl"
      className="max-w-none whitespace-pre-wrap break-words text-right font-body text-[13.5px] leading-[1.75] text-foreground/90 [&_a]:text-primary [&_li]:mb-1 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pr-5"
    >
      <ReactMarkdown
        components={{
          a: ({ href, children }) => (
            <InternalLink href={href} onNavigate={onNavigate}>
              {children}
            </InternalLink>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  if (!text) return null;
  return (
    <button
      type="button"
      title="کپی"
      aria-label="کپی متن پیام"
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(text);
          setOk(true);
          setTimeout(() => setOk(false), 1200);
        } catch {
          /* ignore */
        }
      }}
      className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition hover:bg-black/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"
    >
      {ok ? <Check className="h-4 w-4 text-primary" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      <span className="sr-only" role="status">
        {ok ? "کپی شد" : ""}
      </span>
    </button>
  );
}

/** Typing — bot LEFT (messenger) */
export function TypingIndicator({ mode = "customer" }: { mode?: "customer" | "admin" }) {
  return (
    <div dir="ltr" role="status" className="flex items-end justify-start gap-2">
      <span className="sr-only">دستیار در حال نوشتن است</span>
      <div
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          mode === "admin" ? "bg-foreground text-background" : "bg-primary/15 text-primary"
        }`}
      >
        <Bot className="h-3.5 w-3.5" aria-hidden />
      </div>
      <div aria-hidden="true" className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-secondary/40 bg-card px-4 py-3 shadow-sm">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/55 [animation-delay:-0.3s] motion-reduce:animate-none" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/55 [animation-delay:-0.15s] motion-reduce:animate-none" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/55 motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/**
 * Messenger layout (physical directions):
 * - User → RIGHT
 * - Bot → LEFT
 * Row uses dir=ltr so flex side is stable under page RTL.
 */
export default function MessageBubble({ message, onQuickReply, mode = "customer", onNavigate }: { message: Message; onQuickReply: (msg: string) => void; mode?: "customer" | "admin"; onNavigate?: () => void }) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div dir="ltr" role="article" aria-label="پیام شما" className="group flex animate-in fade-in slide-in-from-bottom-1 items-end justify-end gap-2 duration-200 motion-reduce:animate-none">
        <div className="max-w-[min(82%,300px)] space-y-1 sm:max-w-[78%]">
          {(message.attachments?.length ?? 0) > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5">
              {(message.attachments ?? []).map((a, i) =>
                a.type === "image" ? (
                  <OptimizedImage
                    key={i}
                    src={a.url}
                    alt="تصویر پیوست‌شده"
                    width={176}
                    height={176}
                    className="max-h-44 max-w-full rounded-2xl rounded-br-md border border-primary/15 object-cover shadow-sm"
                  />
                ) : null
              )}
            </div>
          )}
          {message.content ? (
            <div
              dir="rtl"
              className="rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-right font-body text-[13.5px] leading-[1.7] text-primary-foreground shadow-md shadow-primary/15"
            >
              {message.content}
            </div>
          ) : null}
          {message.pending && (
            <p className="text-left font-body text-xs text-muted-foreground/80">در حال ارسال…</p>
          )}
        </div>
        <div aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary">
          <User className="h-3.5 w-3.5" aria-hidden />
        </div>
      </div>
    );
  }

  return (
    <div dir="ltr" role="article" aria-label="دستیار آنتیک" className="group flex animate-in fade-in slide-in-from-bottom-1 items-end justify-start gap-2 duration-200 motion-reduce:animate-none">
      <div
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          mode === "admin" ? "bg-foreground text-background" : "bg-primary/15 text-primary"
        }`}
      >
        <Bot className="h-3.5 w-3.5" aria-hidden />
      </div>
      <div className="w-full max-w-[min(88%,340px)] sm:max-w-[82%]">
        <div className="relative rounded-2xl rounded-bl-md border border-secondary/40 bg-card px-3.5 py-2.5 pl-11 text-right shadow-sm">
          <div className="absolute left-1 top-1">
            <CopyBtn text={message.content || ""} />
          </div>
          {message.content ? <MarkdownBody content={message.content} onNavigate={onNavigate} /> : null}
          <Blocks
            blocks={message.blocks || []}
            onQuickReply={onQuickReply}
            onlyQuick={false}
            onNavigate={onNavigate}
          />
        </div>
        <Blocks
          blocks={message.blocks || []}
          onQuickReply={onQuickReply}
          onlyQuick
          onNavigate={onNavigate}
        />
      </div>
    </div>
  );
}
