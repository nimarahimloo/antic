"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  MessageCircle,
  X,
  Send,
  Maximize2,
  Minimize2,
  Plus,
  Volume2,
  VolumeX,
  ImagePlus,
  Loader2,
  Sparkles,
} from "lucide-react";
import MessageBubble, { TypingIndicator } from "@/components/agent/MessageBubble";
import { OptimizedImage } from "@/components/ui/image";
import { api } from "@/api";
import {
  playSendSound,
  playReceiveSound,
  unlockChatSounds,
  setChatSoundsMuted,
} from "@/lib/chatSounds";

export interface Message {
  role: "user" | "assistant";
  content?: string;
  attachments?: Array<{ type: string; url: string }>;
  blocks?: Array<{ type: string; items: unknown[] }>;
  pending?: boolean;
  _localId?: string;
  id?: string;
}

interface FloatingBotProps {
  title?: string;
  subtitle?: string;
  starters?: string[];
  accentClass?: string;
}

const DEFAULT_STARTERS = [
  "برای پذیرایی چه پرده‌ای پیشنهاد می‌کنید؟",
  "تفاوت زبرا و شید چیست؟",
  "هزینه نصب حدوداً چقدر است؟",
];

export default function FloatingBot({
  title = "مشاور هوشمند",
  subtitle = "آنلاین",
  starters = DEFAULT_STARTERS,
  accentClass = "bg-primary text-primary-foreground",
}: FloatingBotProps) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");
  const [unread, setUnread] = useState(0);
  // Always start false so SSR HTML matches the first client paint (React #418).
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("antic_bot_muted") === "1") setMuted(true);
    } catch {
      /* ignore */
    }
  }, []);

  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendingRef = useRef(false);
  const allowReceiveSound = useRef(false);
  const bootstrapped = useRef(false);
  const localIdCounter = useRef(0);

  const scrollToEnd = useCallback((smooth = true) => {
    requestAnimationFrame(() => {
      endRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
    });
  }, []);

  const ensureConversation = useCallback(
    async (forceNew = false) => {
      if (!forceNew && conversationId) return conversationId;
      setLoading(true);
      setErrorBanner("");
      try {
        const storageKey = "antic_bot_conversation";
        if (!forceNew) {
          try {
            const stored = localStorage.getItem(storageKey);
            if (stored) {
              setConversationId(stored);
              setLoading(false);
              return stored;
            }
          } catch {
            /* ignore */
          }
        } else {
          try {
            localStorage.removeItem(storageKey);
          } catch {
            /* ignore */
          }
          setMessages([]);
        }
        const conv = (await api.agent.createConversation({
          title: forceNew ? "گفتگوی جدید" : undefined,
        })) as { id: string };
        setConversationId(conv.id);
        try {
          localStorage.setItem(storageKey, conv.id);
        } catch {
          /* ignore */
        }
        setLoading(false);
        return conv.id;
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : "خطا در شروع گفتگو");
        setLoading(false);
        return null;
      }
    },
    [conversationId],
  );

  useEffect(() => {
    if (open && !bootstrapped.current) {
      bootstrapped.current = true;
      void ensureConversation(false);
    }
  }, [open, ensureConversation]);

  useEffect(() => {
    setChatSoundsMuted(muted);
    try {
      localStorage.setItem("antic_bot_muted", muted ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [muted]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      scrollToEnd(false);
      inputRef.current?.focus();
    }
  }, [open, scrollToEnd]);

  useEffect(() => {
    scrollToEnd(true);
  }, [messages, sending, scrollToEnd]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && !pendingImage) || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setErrorBanner("");
    const localId = `local-${++localIdCounter.current}`;
    const userMsg: Message = {
      role: "user",
      content: trimmed || undefined,
      attachments: pendingImage ? [{ type: "image", url: pendingImage }] : undefined,
      pending: true,
      _localId: localId,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    const imageToSend = pendingImage;
    setPendingImage(null);
    void playSendSound();

    try {
      const cid = (await ensureConversation(false)) || conversationId;
      if (!cid) throw new Error("گفتگو آماده نشد");
      const res = (await api.agent.sendMessage({
        conversationId: cid,
        content: trimmed,
        attachments: imageToSend ? [{ type: "image", url: imageToSend }] : undefined,
      })) as { messages?: Message[]; assistant?: Message };
      const next = res.messages || (res.assistant ? [...messages, userMsg, res.assistant] : null);
      if (next) {
        setMessages(next.map((m) => ({ ...m, pending: false })));
      } else {
        setMessages((prev) =>
          prev.map((m) => (m._localId === localId ? { ...m, pending: false } : m)),
        );
      }
      if (allowReceiveSound.current) void playReceiveSound();
      allowReceiveSound.current = true;
      if (!open) setUnread((u) => u + 1);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "ارسال ناموفق بود");
      setMessages((prev) => prev.filter((m) => m._localId !== localId));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const onStarter = (text: string) => {
    void sendMessage(text);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = (await api.integrations.Core.UploadFile({ file })) as { file_url?: string; url?: string };
      const url = uploaded.file_url || uploaded.url;
      if (url) setPendingImage(url);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "آپلود تصویر ناموفق بود");
    } finally {
      setUploading(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
    if (e.key === "Escape") setOpen(false);
  };

  const showStarters =
    !sending &&
    !loading &&
    starters?.length > 0 &&
    messages.filter((m) => m.role === "user").length === 0;

  const statusLabel = sending
    ? "در حال نوشتن…"
    : loading
      ? "در حال اتصال…"
      : subtitle || "آنلاین";

  const panelClass = expanded
    ? "fixed inset-3 z-[90] flex flex-col overflow-hidden rounded-2xl border border-secondary/70 bg-card shadow-2xl md:inset-auto md:bottom-6 md:end-6 md:h-[min(88vh,720px)] md:w-[440px]"
    : "fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] inset-x-3 z-[90] flex h-[min(70vh,560px)] flex-col overflow-hidden rounded-2xl border border-secondary/70 bg-card shadow-2xl md:bottom-6 md:end-6 md:start-auto md:inset-x-auto md:h-[min(78vh,640px)] md:w-[400px]";

  const fabClass = `fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] end-4 z-[90] flex h-14 w-14 items-center justify-center rounded-full shadow-xl transition hover:scale-105 active:scale-95 md:bottom-6 md:end-6 ${accentClass}`;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => {
            unlockChatSounds();
            setOpen(true);
          }}
          className={fabClass}
          aria-label={title}
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-20" />
          <Sparkles className="relative h-6 w-6" />
          {unread > 0 && (
            <span className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 font-display text-[10px] font-bold text-destructive-foreground">
              {unread > 9 ? "۹+" : unread}
            </span>
          )}
        </button>
      )}

      {open && (
        <div className={panelClass} role="dialog" aria-modal="true" aria-label={title} dir="rtl">
          <header className="flex shrink-0 items-center gap-2 border-b border-secondary/60 bg-background/95 px-3 py-2.5 backdrop-blur">
            <div className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${accentClass}`}>
              <MessageCircle className="h-5 w-5" />
              <span className="absolute bottom-0 end-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
            </div>
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate font-display text-sm font-black text-foreground">{title}</p>
              <p className="truncate font-body text-[11px] text-muted-foreground">{statusLabel}</p>
            </div>
            <button type="button" title={muted ? "فعال‌سازی صدا" : "قطع صدا"} onClick={() => setMuted((v) => !v)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground">
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button type="button" title="گفتگوی جدید" onClick={() => ensureConversation(true)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground">
              <Plus className="h-4 w-4" />
            </button>
            <button type="button" title={expanded ? "کوچک" : "بزرگ"} onClick={() => setExpanded((v) => !v)} className="hidden h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground md:flex">
              {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button type="button" title="بستن" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </header>

          {errorBanner ? (
            <div className="border-b border-destructive/30 bg-destructive/10 px-3 py-2 font-body text-xs text-destructive" role="alert">
              {errorBanner}
            </div>
          ) : null}

          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
            {loading && messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 py-10">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="font-body text-xs text-muted-foreground">در حال آماده‌سازی…</p>
              </div>
            ) : (
              <>
                {messages.map((m, i) => (
                  <MessageBubble key={m.id || m._localId || i} message={m} />
                ))}
                {sending ? <TypingIndicator /> : null}
                {showStarters ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {starters.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onStarter(s)}
                        className="rounded-full border border-secondary/70 bg-background px-3 py-1.5 font-body text-xs text-foreground transition hover:border-primary hover:text-primary"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div ref={endRef} />
              </>
            )}
          </div>

          <form onSubmit={onSubmit} className="shrink-0 border-t border-secondary/60 bg-background/95 p-2.5 backdrop-blur">
            {pendingImage ? (
              <div className="mb-2 flex items-center gap-2 rounded-xl border border-secondary/60 bg-card p-2">
                <OptimizedImage src={pendingImage} alt="پیوست" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />
                <p className="truncate font-body text-[11px] text-muted-foreground">آماده ارسال</p>
                <button type="button" className="ms-auto text-xs text-destructive" onClick={() => setPendingImage(null)}>
                  حذف
                </button>
              </div>
            ) : null}
            <div className="flex items-end gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
              <button
                type="button"
                disabled={uploading || sending}
                onClick={() => fileRef.current?.click()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-secondary/70 text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-40"
                aria-label="ارسال تصویر"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              </button>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder="پیام خود را بنویسید…"
                className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-secondary/70 bg-card px-3 py-2 font-body text-sm text-foreground outline-none ring-primary focus:ring-1"
                disabled={sending}
              />
              <button
                type="submit"
                disabled={sending || (!input.trim() && !pendingImage)}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-40 ${accentClass}`}
                aria-label="ارسال"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
