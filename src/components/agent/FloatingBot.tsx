"use client";

import { useEffect, useRef, useState, useCallback, useSyncExternalStore, useId } from "react";
import {
  X,
  Send,
  Phone,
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
import { SITE_PHONE_DISPLAY, SITE_PHONE_HREF } from "@/lib/siteContact";
import { openConsultationModal } from "@/components/consultation/ConsultationModal";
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

/** Matches the 12MB limit on POST /api/media (backend/src/routes/media.ts). */
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

const headerBtnClass =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none";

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
  onClose?: () => void;
}

export default function FloatingBot({
  mode = "customer",
  agentName = "design_consultant",
  storageKey = "antic_bot_customer",
  title = "دستیار طراحی",
  subtitle = "آنلاین · آماده پاسخ",
  context = null,
  starters = [],
  accentClass = "bg-primary text-primary-foreground",
  allowImage = false,
  initialOpen = false,
  onClose,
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
  const [confirmNew, setConfirmNew] = useState(false);
  const muted = useSyncExternalStore(
    subscribeToMutedChanges,
    getMutedSnapshot,
    getServerMutedSnapshot
  );

  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const titleId = `antic-bot-title-${baseId}`;
  const statusId = `antic-bot-status-${baseId}`;
  const inputId = `antic-bot-input-${baseId}`;
  const hintId = `antic-bot-hint-${baseId}`;
  const startersLabelId = `antic-bot-starters-${baseId}`;
  const sendingRef = useRef(false);
  const allowReceiveSound = useRef(false);
  const bootstrapped = useRef(false);
  const localIdCounter = useRef(0);

  const scrollToEnd = useCallback((smooth = true) => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      endRef.current?.scrollIntoView({
        behavior: smooth && !reduceMotion ? "smooth" : "auto",
        block: "end",
      });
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
          setInput("");
          setPendingImage(null);
          setUnread(0);
          setConfirmNew(false);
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
        setErrorBanner("اتصال به دستیار برقرار نشد. اینترنت را بررسی کن و با «تلاش مجدد» دوباره وصل شو.");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [conversationId, storageKey, agentName, mode, title, context]
  );

  const closePanel = useCallback(() => {
    setOpen(false);
    setConfirmNew(false);
    onClose?.();
    // Return focus to the control that opened the panel (header / bottom-tab
    // buttons live outside this component); fall back to the FAB.
    requestAnimationFrame(() => {
      const trigger = triggerRef.current;
      if (trigger && document.contains(trigger)) {
        trigger.focus({ preventScroll: true });
      } else {
        fabRef.current?.focus({ preventScroll: true });
      }
    });
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    triggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Escape closes from anywhere in the panel, and Tab stays inside it
  // (the panel is aria-modal, so background controls must not be tabbable).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePanel();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closePanel]);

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
    if (!open) return;
    // Only follow new messages when the reader is already near the bottom;
    // never yank someone who scrolled up to re-read earlier messages.
    const list = listRef.current;
    const nearBottom =
      !list || list.scrollHeight - list.scrollTop - list.clientHeight < 160;
    if (nearBottom) scrollToEnd(true);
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
      setErrorBanner("این فایل عکس نیست. یک عکس انتخاب کن.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorBanner("حجم عکس بیشتر از ۱۲ مگابایت است. یک عکس کوچک‌تر انتخاب کن.");
      return;
    }
    setUploading(true);
    setErrorBanner("");
    try {
      const media = await api.media.upload(file);
      const url = media.url;
      if (url) setPendingImage(url);
      else setErrorBanner("آپلود عکس انجام نشد. اینترنت را بررسی کن و دوباره تلاش کن.");
    } catch {
      setErrorBanner("آپلود عکس انجام نشد. اینترنت را بررسی کن و دوباره تلاش کن.");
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
          content: "پیام ارسال نشد. اینترنت را بررسی کن و دوباره بفرست.",
        },
      ]);
      setErrorBanner("پیام ارسال نشد. دوباره تلاش کن.");
    } finally {
      sendingRef.current = false;
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Don't send while an IME composition is in progress, and don't
    // double-handle Escape (the panel-level handler closes the dialog).
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const hasUserMessages = messages.some((m) => m.role === "user");
  const effectiveStarters = starters && starters.length > 0 ? starters : [];

  const showStarters = !sending && !loading && effectiveStarters.length > 0 && !hasUserMessages;

  const statusLabel = sending
    ? "دستیار در حال نوشتن است…"
    : loading
      ? "در حال بارگذاری گفتگو…"
      : subtitle || "آنلاین · آماده پاسخ";

  const panelClass = expanded
    ? "fixed inset-3 z-[45] flex flex-col overflow-hidden rounded-2xl border border-secondary/70 bg-card shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none md:inset-auto md:bottom-6 md:end-6 md:start-auto md:h-[min(88dvh,720px)] md:w-[440px]"
    : "fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] inset-x-3 z-[45] flex h-[min(70dvh,560px)] flex-col overflow-hidden rounded-2xl border border-secondary/70 bg-card shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none md:bottom-6 md:end-6 md:start-auto md:inset-x-auto md:h-[min(78dvh,640px)] md:w-[400px]";

  // Visible on all viewports when used standalone; sits above the mobile
  // bottom tab bar (z-40) and respects the safe area.
  const fabClass = `fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] end-4 z-[46] flex h-14 w-14 items-center justify-center rounded-full border border-primary/30 shadow-xl transition hover:scale-[1.04] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:end-6 md:bottom-6 motion-reduce:transition-none motion-reduce:hover:scale-100 ${accentClass}`;

  const fabLabel =
    unread > 0
      ? `گفتگو با ${title}، ${unread.toLocaleString("fa-IR")} پیام خوانده‌نشده`
      : `گفتگو با ${title}`;

  return (
    <>
      {!open && (
        <button
          ref={fabRef}
          type="button"
          onClick={() => {
            unlockChatSounds();
            setUnread(0);
            setOpen(true);
          }}
          className={fabClass}
          aria-label={fabLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <Sparkles className="h-6 w-6" aria-hidden />
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 font-display text-xs font-bold text-destructive-foreground"
            >
              {unread > 9 ? "۹+" : unread.toLocaleString("fa-IR")}
            </span>
          )}
        </button>
      )}

      {open && (
        <div
          ref={panelRef}
          className={panelClass}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={statusId}
          dir="rtl"
        >
          <header className="flex shrink-0 items-center gap-1.5 border-b border-secondary/60 bg-background/95 px-2.5 py-2 backdrop-blur sm:gap-2 sm:px-3">
            <div aria-hidden="true" className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${accentClass}`}>
              <Sparkles className="h-5 w-5" aria-hidden />
              <span className="absolute bottom-0 end-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
            </div>
            <div className="min-w-0 flex-1 text-right">
              <h2 id={titleId} className="truncate font-display text-sm font-black text-foreground">{title}</h2>
              <p id={statusId} aria-live="polite" className="truncate font-body text-xs text-muted-foreground">
                {statusLabel}
              </p>
            </div>
            {mode !== "customer" ? (
            <button
              type="button"
              title={muted ? "فعال کردن صدای پیام‌ها" : "قطع صدای پیام‌ها"}
              aria-label={muted ? "فعال کردن صدای پیام‌ها" : "قطع صدای پیام‌ها"}
              aria-pressed={muted}
              onClick={() => {
                try {
                  localStorage.setItem("antic_bot_muted", muted ? "0" : "1");
                } catch {
                  /* ignore */
                }
                window.dispatchEvent(new Event(MUTE_CHANGE_EVENT));
              }}
              className={headerBtnClass}
            >
              {muted || isChatSoundsMuted() ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
            </button>
            ) : null}
            <button
              type="button"
              title="شروع گفتگوی جدید"
              aria-label="شروع گفتگوی جدید"
              disabled={sending || loading}
              onClick={() => {
                if (hasUserMessages) setConfirmNew(true);
                else void ensureConversation(true);
              }}
              className={headerBtnClass}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
            {mode !== "customer" ? (
            <button
              type="button"
              title={expanded ? "کوچک کردن پنل گفتگو" : "بزرگ کردن پنل گفتگو"}
              aria-label={expanded ? "کوچک کردن پنل گفتگو" : "بزرگ کردن پنل گفتگو"}
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none md:flex"
            >
              {expanded ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
            </button>
            ) : null}
            <button type="button" title="بستن گفتگو" aria-label="بستن گفتگو" onClick={closePanel} className={headerBtnClass}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          </header>

          {confirmNew && (
            <div role="alert" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-secondary/60 bg-secondary/30 px-3 py-2">
              <p className="min-w-0 flex-1 font-body text-[12px] leading-5 text-foreground">
                این گفتگو پاک شود و گفتگوی تازه‌ای شروع شود؟
              </p>
              <button
                type="button"
                onClick={() => void ensureConversation(true)}
                className="min-h-[2.75rem] rounded-lg bg-destructive px-3.5 font-body text-[12px] font-bold text-destructive-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                بله، گفتگوی جدید
              </button>
              <button
                type="button"
                onClick={() => setConfirmNew(false)}
                className="min-h-[2.75rem] rounded-lg border border-secondary bg-card px-3.5 font-body text-[12px] font-bold text-foreground transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                انصراف
              </button>
            </div>
          )}

          {errorBanner && (
            <div role="alert" className="flex shrink-0 items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-3 py-2" dir="rtl">
              <p className="min-w-0 flex-1 font-body text-[12px] leading-5 text-destructive">{errorBanner}</p>
              <button
                type="button"
                onClick={() => void ensureConversation()}
                disabled={loading}
                className="min-h-[2.75rem] shrink-0 rounded-lg border border-destructive/40 bg-card px-3 font-body text-[12px] font-bold text-destructive transition hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
              >
                تلاش مجدد
              </button>
              <button
                type="button"
                aria-label="بستن پیام خطا"
                title="بستن پیام خطا"
                onClick={() => setErrorBanner("")}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-destructive transition hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          )}

          <div
            ref={listRef}
            dir="rtl"
            role="log"
            aria-label="پیام‌های گفتگو"
            aria-relevant="additions"
            className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain bg-gradient-to-b from-background/50 to-card px-3 py-3"
          >
            {loading && messages.length === 0 ? (
              <div role="status" className="flex flex-col items-center justify-center gap-3 py-14">
                <Loader2 className="h-7 w-7 animate-spin text-primary motion-reduce:animate-none" aria-hidden />
                <p className="font-body text-xs text-muted-foreground">در حال بارگذاری گفتگو…</p>
              </div>
            ) : messages.length === 0 && !sending ? (
              <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-12 text-center">
                <div aria-hidden="true" className={`flex h-12 w-12 items-center justify-center rounded-full ${accentClass}`}>
                  <Sparkles className="h-6 w-6" aria-hidden />
                </div>
                <p className="font-display text-sm font-bold text-foreground">سلام! من مشاور پرده آنتیک‌ام 🌿</p>
                <p className="max-w-[290px] font-body text-[12px] leading-6 text-muted-foreground">
                  فضاتون رو به زبون خودتون بگید؛ مثلاً «نشیمن روشن میخوام» یا «اتاق خواب تاریک». مدل مناسب رو از کاتالوگ واقعی پیدا می‌کنم و قدم بعدی — اندازه‌گیری و قیمت — رو هم راهنمایی می‌کنم.
                </p>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => (
                  <MessageBubble
                    key={msg._localId || msg.id || `${msg.role}-${idx}-${(msg.content || "").slice(0, 12)}`}
                    message={
                      mode === "customer" && msg.blocks
                        ? { ...msg, blocks: msg.blocks.filter((b) => b.type !== "quick_replies") }
                        : msg
                    }
                    mode={mode}
                    onQuickReply={(t) => send(t)}
                    onNavigate={closePanel}
                  />
                ))}
                {sending && <TypingIndicator mode={mode} />}
                <div ref={endRef} className="h-1" />
              </>
            )}
          </div>

          {showStarters && (
            <div className="shrink-0 border-t border-secondary/40 bg-background/40 px-3 pb-2 pt-2.5">
              <p id={startersLabelId} className="mb-2 font-body text-xs font-bold text-muted-foreground">
                پیشنهاد برای شروع
              </p>
              <div role="group" aria-labelledby={startersLabelId} className="flex flex-wrap justify-start gap-1.5">
                {effectiveStarters.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={sending}
                    onClick={() => send(s)}
                    className="min-h-[2.75rem] rounded-full border border-secondary/70 bg-card px-3.5 py-2 font-body text-[12px] leading-5 text-foreground transition hover:border-primary hover:text-primary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "customer" && (
            <div className="shrink-0 border-t border-secondary/40 bg-background/70 px-3 py-2.5">
              <p className="mb-2 font-body text-[11px] leading-4 text-muted-foreground">
                ترجیح می‌دید مستقیم با مدیریت صحبت کنید؟ اندازه‌گیری و قیمت نهایی اونجا مشخص می‌شه.
              </p>
              <div className="flex gap-2">
                <a
                  href={SITE_PHONE_HREF}
                  aria-label={`تماس با مدیریت آنتیک: ${SITE_PHONE_DISPLAY}`}
                  className="inline-flex min-h-[2.75rem] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 font-body text-[13px] font-bold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden />
                  تماس با مدیریت
                  <span dir="ltr" className="text-[11px] opacity-90">{SITE_PHONE_DISPLAY}</span>
                </a>
                <button
                  type="button"
                  onClick={() => openConsultationModal()}
                  className="inline-flex min-h-[2.75rem] items-center justify-center rounded-xl border border-secondary bg-card px-3.5 font-body text-[13px] font-bold text-foreground transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  فرم مشاوره
                </button>
              </div>
            </div>
          )}

          {pendingImage && (
            <div className="flex shrink-0 items-center gap-2 border-t border-secondary/40 px-3 py-2">
              <OptimizedImage src={pendingImage} alt="عکس پیوست‌شده" className="h-12 w-12 rounded-lg object-cover ring-1 ring-secondary" width={48} height={48} />
              <div className="min-w-0 flex-1 text-right">
                <p className="truncate font-body text-[12px] text-muted-foreground">عکس آمادهٔ ارسال است</p>
              </div>
              <button
                type="button"
                aria-label="حذف عکس پیوست‌شده"
                title="حذف عکس پیوست‌شده"
                className="flex min-h-[2.75rem] items-center gap-1.5 rounded-lg px-3 font-body text-[12px] font-bold text-destructive transition hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onClick={() => setPendingImage(null)}
              >
                <X className="h-4 w-4" aria-hidden />
                حذف عکس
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
                <button
                  type="button"
                  disabled={uploading || sending}
                  title="افزودن عکس به پیام"
                  aria-label="افزودن عکس به پیام"
                  onClick={() => fileRef.current?.click()}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-secondary/70 text-muted-foreground transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 motion-reduce:transition-none"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />}
                </button>
              </>
            )}
            <label htmlFor={inputId} className="sr-only">
              متن پیام برای {title}
            </label>
            <textarea
              id={inputId}
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              dir="rtl"
              aria-describedby={hintId}
              placeholder={mode === "admin" ? "دستور یا پرسشت را بنویس…" : "پیامت را بنویس…"}
              className="max-h-[120px] min-h-[44px] flex-1 resize-none rounded-xl border border-secondary bg-card px-3 py-2.5 text-right font-body text-sm leading-5 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60 motion-reduce:transition-none"
              disabled={loading && messages.length === 0}
            />
            <button
              type="submit"
              disabled={sending || (!input.trim() && !pendingImage)}
              title="ارسال پیام"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-40 motion-reduce:transition-none ${accentClass}`}
              aria-label={sending ? "در حال ارسال پیام" : "ارسال پیام"}
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Send className="h-4 w-4 -scale-x-100" aria-hidden />}
            </button>
          </form>
          <p id={hintId} className="sr-only shrink-0 bg-background/95 px-3 pb-2 text-center font-body text-xs leading-4 text-muted-foreground md:not-sr-only md:block">
            Enter برای ارسال · Shift + Enter برای خط جدید · Esc برای بستن گفتگو
          </p>
        </div>
      )}
    </>
  );
}
