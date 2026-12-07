"use client";

import { useEffect, useRef, useState, useCallback, useSyncExternalStore } from "react";
import {
  MessageCircle,
  X,
  Send,
  Loader2,
  Sparkles,
  ImagePlus,
  RotateCcw,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
} from "lucide-react";
import MessageBubble, { TypingIndicator } from "@/components/agent/MessageBubble";
import { OptimizedImage } from "@/components/ui/image";
import { api } from "@/api";
import {
  playSendSound,
  playReceiveSound,
  unlockChatSounds,
  setChatSoundsMuted,
  isChatSoundsMuted,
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

const MUTE_CHANGE_EVENT = "antic-bot-mute-change";

function getMutedSnapshot() {
  try {
    return localStorage.getItem("antic_bot_muted") === "1";
  } catch {
    return false;
  }
}

function subscribeToMutedChanges(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(MUTE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(MUTE_CHANGE_EVENT, onChange);
  };
}

function getServerMutedSnapshot() {
  return false;
}

interface FloatingBotProps {
  mode?: "customer" | "admin";
  agentName?: string;
  storageKey?: string;
  title?: string;
  subtitle?: string;
  context?: Record<string, unknown> | null;
  starters?: string[];
  accentClass?: string;
  allowImage?: boolean;
  initialOpen?: boolean;
}

export default function FloatingBot({
  mode = "customer",
  agentName = "design_consultant",
  storageKey = "antic_bot_customer",
  title = "مشاور طراحی",
  subtitle = "آنلاین",
  context = null,
  starters = [],
  accentClass = "bg-primary text-primary-foreground",
  allowImage = false,
  initialOpen = false,
}: FloatingBotProps) {
  const [open, setOpen] = useState(initialOpen);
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
  const muted = useSyncExternalStore(
    subscribeToMutedChanges,
    getMutedSnapshot,
    getServerMutedSnapshot
  );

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
        if (!forceNew) {
          const stored = localStorage.getItem(storageKey);
          if (stored) {
            try {
              const conv = await api.agents.getConversation(stored);
              setConversationId(conv.id);
              setMessages(
                (conv.messages || []).map((m) => ({
                  ...m,
                  role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
                }))
              );
              bootstrapped.current = true;
              return conv.id;
            } catch {
              localStorage.removeItem(storageKey);
            }
          }
        } else {
          localStorage.removeItem(storageKey);
          setConversationId(null);
          setMessages([]);
          allowReceiveSound.current = false;
          bootstrapped.current = false;
        }
        const conv = await api.agents.createConversation({
          agent_name: agentName,
          metadata: { mode, name: title, context },
        });
        setConversationId(conv.id);
        setMessages(
          (conv.messages || []).map((m) => ({
            ...m,
            role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
          }))
        );
        bootstrapped.current = true;
        localStorage.setItem(storageKey, conv.id);
        return conv.id;
      } catch {
        setErrorBanner("وصل نشد. یک بار دیگر باز کنید.");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [conversationId, storageKey, agentName, mode, title, context]
  );

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void ensureConversation().then(() => {
        setTimeout(() => inputRef.current?.focus(), 200);
        scrollToEnd(false);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, ensureConversation, scrollToEnd]);

  useEffect(() => {
    setChatSoundsMuted(muted);
    try {
      localStorage.setItem("antic_bot_muted", muted ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [muted]);

  useEffect(() => {
    if (open) scrollToEnd(true);
  }, [messages, sending, open, scrollToEnd]);

  useEffect(() => {
    if (!bootstrapped.current) return;
    if (!allowReceiveSound.current) return;
    if (!messages.length) return;
    const last = messages[messages.length - 1];
    if (last?.role === "assistant" && !last.pending && !sending) {
      playReceiveSound();
      allowReceiveSound.current = false;
    }
  }, [messages, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  const pickImage = async (file: File | null) => {
    if (!file || !allowImage) return;
    if (!file.type?.startsWith("image/")) {
      setErrorBanner("فقط عکس بفرستید.");
      return;
    }
    setUploading(true);
    setErrorBanner("");
    try {
      const media = await api.media.upload(file);
      const url = media.url;
      if (url) setPendingImage(url);
      else setErrorBanner("آپلود نشد.");
    } catch {
      setErrorBanner("آپلود نشد.");
    } finally {
      setUploading(false);
    }
  };

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if ((!content && !pendingImage) || sendingRef.current) return;

    sendingRef.current = true;
    unlockChatSounds();
    playSendSound();

    const attachments = pendingImage ? [{ type: "image", url: pendingImage }] : undefined;
    localIdCounter.current += 1;
    const localId = `local-${localIdCounter.current}`;
    const optimistic: Message = {
      role: "user",
      content: content || (attachments ? "تصویر" : ""),
      attachments,
      pending: true,
      _localId: localId,
    };

    setInput("");
    setPendingImage(null);
    setErrorBanner("");
    setMessages((m) => [...m, optimistic]);
    setSending(true);
    allowReceiveSound.current = true;

    try {
      const id = await ensureConversation();
      if (!id) throw new Error("no conversation");
      const conv = await api.agents.addMessage(id, {
        role: "user",
        content: content || (attachments ? "[تصویر]" : ""),
        attachments,
        context: context || undefined,
      });
      await new Promise((r) => setTimeout(r, 650));

      const next = (conv.messages || []).map((m) => ({
        ...m,
        role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
      }));
      setMessages(next);
      if (!open) {
        const lastMsg = next[next.length - 1];
        if (lastMsg?.role === "assistant") setUnread((u) => u + 1);
      }
      const last = next[next.length - 1];
      if (last?.role === "assistant") {
        playReceiveSound();
        allowReceiveSound.current = false;
      }
    } catch {
      allowReceiveSound.current = false;
      setMessages((m) => [
        ...m.filter((x) => x._localId !== localId),
        { ...optimistic, pending: false },
        {
          role: "assistant",
          content: "ارسال نشد. دوباره تلاش کنید.",
          blocks: [
            {
              type: "quick_replies",
              items: [{ label: "دوباره بفرست", message: content || "سلام" }],
            },
          ],
        },
      ]);
      setErrorBanner("ارسال ناموفق بود.");
    } finally {
      sendingRef.current = false;
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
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
            setUnread(0);
            setOpen(true);
          }}
          className={fabClass}
          aria-label={title}
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-20" />
          <Sparkles className="relative h-6 w-6" />
          {unread > 0 && (
            <span className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 font-display text-[11px] font-bold text-destructive-foreground">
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
              <p className={`truncate font-body text-[11px] ${sending ? "text-primary" : "text-emerald-600"}`}>
                {statusLabel}
              </p>
            </div>
            <button type="button" title={muted ? "فعال‌سازی صدا" : "قطع صدا"} onClick={() => {
              try {
                localStorage.setItem("antic_bot_muted", muted ? "0" : "1");
              } catch {
                /* ignore */
              }
              window.dispatchEvent(new Event(MUTE_CHANGE_EVENT));
            }} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground">
              {muted || isChatSoundsMuted() ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button type="button" title="گفتگوی جدید" onClick={() => ensureConversation(true)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground">
              <RotateCcw className="h-4 w-4" />
            </button>
            <button type="button" title={expanded ? "کوچک" : "بزرگ"} onClick={() => setExpanded((v) => !v)} className="hidden h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground md:flex">
              {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button type="button" title="بستن" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </header>

          {errorBanner && (
            <div className="shrink-0 border-b border-destructive/30 bg-destructive/10 px-3 py-1.5 text-center font-body text-[11px] text-destructive" dir="rtl">
              {errorBanner}
            </div>
          )}

          <div ref={listRef} dir="rtl" className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain bg-gradient-to-b from-background/50 to-card px-3 py-3">
            {loading && messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <p className="font-body text-xs text-muted-foreground">در حال آماده‌سازی…</p>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => (
                  <MessageBubble
                    key={msg._localId || msg.id || `${msg.role}-${idx}-${(msg.content || "").slice(0, 12)}`}
                    message={msg}
                    mode={mode}
                    onQuickReply={(t) => send(t)}
                    onNavigate={() => setOpen(false)}
                  />
                ))}
                {sending && <TypingIndicator mode={mode} />}
                <div ref={endRef} className="h-1" />
              </>
            )}
          </div>

          {showStarters && (
            <div className="flex shrink-0 flex-wrap justify-end gap-1.5 border-t border-secondary/40 bg-background/40 px-3 py-2">
              {starters.map((s) => (
                <button key={s} type="button" disabled={sending} onClick={() => send(s)} className="rounded-full border border-secondary/70 bg-card px-2.5 py-1 font-body text-[11px] text-foreground transition hover:border-primary hover:text-primary active:scale-95 disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          )}

          {pendingImage && (
            <div className="flex shrink-0 items-center gap-2 border-t border-secondary/40 px-3 py-2">
              <OptimizedImage src={pendingImage} alt="" className="h-12 w-12 rounded-lg object-cover ring-1 ring-secondary" width={48} height={48} />
              <div className="min-w-0 flex-1 text-right">
                <p className="truncate font-body text-[11px] text-muted-foreground">آماده ارسال</p>
              </div>
              <button type="button" className="me-2 text-xs font-bold text-destructive" onClick={() => setPendingImage(null)}>
                حذف
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex shrink-0 items-end gap-2 border-t border-secondary/60 bg-background/95 p-2.5 backdrop-blur"
            dir="rtl"
            style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
          >
            {allowImage && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    pickImage(f);
                  }}
                />
                <button type="button" disabled={uploading || sending} onClick={() => fileRef.current?.click()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-secondary/70 text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-40" aria-label="ارسال تصویر">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                </button>
              </>
            )}
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              dir="rtl"
              placeholder={mode === "admin" ? "دستور یا سوال…" : "پیامت را بنویس…"}
              className="max-h-[120px] min-h-[40px] flex-1 resize-none rounded-xl border border-secondary bg-card px-3 py-2.5 text-right font-body text-sm leading-5 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
              disabled={loading && messages.length === 0}
            />
            <button type="submit" disabled={sending || (!input.trim() && !pendingImage)} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-40 ${accentClass}`} aria-label="ارسال">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 -scale-x-100" />}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
