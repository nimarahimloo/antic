"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import { Bot, Check, Copy, ExternalLink, User } from "lucide-react";
import { Message } from "@/components/agent/FloatingBot";
import { OptimizedImage } from "@/components/ui/image";

function InternalLink({ href, children, onNavigate }: { href: string | undefined; children: React.ReactNode; onNavigate?: () => void }) {
  if (!href) return <span>{children}</span>;
  if (href.startsWith("http") || href.startsWith("//")) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-0.5 font-semibold text-primary underline-offset-2 hover:underline"
      >
        {children}
        <ExternalLink className="h-3 w-3" />
      </a>
    );
  }
  return (
    <Link href={href} onClick={() => onNavigate?.()} className="font-semibold text-primary underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}

function ModelCards({ items, onNavigate }: { items: Array<{ id: string; href?: string; image?: string; title: string; subtitle?: string }>; onNavigate?: () => void }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2.5 grid grid-cols-2 gap-2" dir="rtl">
      {items.map((it) => (
        <Link
          key={it.id || it.href}
          href={it.href || "#"}
          onClick={() => onNavigate?.()}
          className="group overflow-hidden rounded-xl border border-secondary/60 bg-background/80 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
        >
          <div className="relative aspect-[4/3] overflow-hidden bg-secondary/30">
            {it.image ? (
              <OptimizedImage
                src={it.image}
                alt=""
                fill
                className="object-cover transition duration-300 group-hover:scale-105"
                sizes="50vw"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[11px] text-muted-foreground">
                بدون تصویر
              </div>
            )}
          </div>
          <div className="p-2">
            <p className="line-clamp-1 font-display text-[11px] font-bold text-foreground">{it.title}</p>
            {it.subtitle && (
              <p className="mt-0.5 line-clamp-1 font-body text-[11px] text-muted-foreground">{it.subtitle}</p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}

function LinkButtons({ items, onNavigate }: { items: Array<{ label: string; href?: string }>; onNavigate?: () => void }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5" dir="rtl">
      {items.map((it, i) => {
        const inner = (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/5 px-3 py-1.5 font-body text-[11px] font-bold text-primary transition hover:bg-primary/15 active:scale-95">
            {it.label}
          </span>
        );
        if (it.href?.startsWith("http")) {
          return <a key={i} href={it.href} target="_blank" rel="noreferrer">{inner}</a>;
        }
        return <Link key={i} href={it.href || "/"} onClick={() => onNavigate?.()}>{inner}</Link>;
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
          className="rounded-full border border-primary/40 bg-card px-3 py-1.5 font-body text-[11px] font-medium text-primary shadow-sm transition hover:bg-primary hover:text-primary-foreground active:scale-[0.98]"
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
      className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/50 transition hover:bg-black/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {ok ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
      <span className="sr-only" role="status">
        {ok ? "کپی شد" : ""}
      </span>
    </button>
  );
}

/** Typing — bot LEFT (messenger) */
export function TypingIndicator({ mode = "customer" }: { mode?: "customer" | "admin" }) {
  return (
    <div dir="ltr" className="flex items-end justify-start gap-2" aria-label="در حال نوشتن">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          mode === "admin" ? "bg-foreground text-background" : "bg-primary/15 text-primary"
        }`}
      >
        <Bot className="h-3.5 w-3.5" />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-secondary/40 bg-card px-4 py-3 shadow-sm">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/55 [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/55 [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/55" />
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
      <div dir="ltr" className="group flex animate-in fade-in slide-in-from-bottom-1 items-end justify-end gap-2 duration-200">
        <div className="max-w-[min(82%,300px)] space-y-1 sm:max-w-[78%]">
          {(message.attachments?.length ?? 0) > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5">
              {(message.attachments ?? []).map((a, i) =>
                a.type === "image" ? (
                  <OptimizedImage
                    key={i}
                    src={a.url}
                    alt=""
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
            <p className="text-left font-body text-[11px] text-muted-foreground/80">در حال ارسال…</p>
          )}
        </div>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary">
          <User className="h-3.5 w-3.5" />
        </div>
      </div>
    );
  }

  return (
    <div dir="ltr" className="group flex animate-in fade-in slide-in-from-bottom-1 items-end justify-start gap-2 duration-200">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          mode === "admin" ? "bg-foreground text-background" : "bg-primary/15 text-primary"
        }`}
      >
        <Bot className="h-3.5 w-3.5" />
      </div>
      <div className="w-full max-w-[min(88%,340px)] sm:max-w-[82%]">
        <div className="relative rounded-2xl rounded-bl-md border border-secondary/40 bg-card px-3.5 py-2.5 pl-9 text-right shadow-sm">
          <div className="absolute left-1.5 top-1.5">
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
