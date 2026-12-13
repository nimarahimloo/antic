"use client";

import { useEffect, useId, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, RefreshCw, Save, Sparkles, X } from "lucide-react";
import { api, type Media } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { GeneratingImageFrame } from "@/components/ui/GeneratingImageFrame";

const PROMPT_STORAGE_PREFIX = "antic.admin.ai-image-prompt.v1:";
const MAX_PROMPT_LENGTH = 4_000;

type Aspect = "square" | "landscape" | "portrait";

interface GeneratedPreview {
  blob: Blob;
  objectUrl: string;
  mimeType: string;
  provider: string;
  model: string;
  width: number;
  height: number;
}

interface AdminAIImageAssistantProps {
  /** Stable per page/entity/field key; saved prompts are isolated by this scope. */
  contextKey: string;
  contextTitle: string;
  defaultPrompt: string;
  onUse: (media: Media) => void | Promise<void>;
  width?: number;
  height?: number;
  aspect?: Aspect;
  disabled?: boolean;
  compact?: boolean;
}

function makeRequestKey() {
  const nonce = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `admin-image-${nonce}`;
}

function fileExtension(mimeType: string) {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

function safeFileStem(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "admin-image";
}

export function AdminAIImageAssistant({
  contextKey,
  contextTitle,
  defaultPrompt,
  onUse,
  width = 1024,
  height = 1024,
  aspect = "square",
  disabled = false,
  compact = false,
}: AdminAIImageAssistantProps) {
  const promptId = useId();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [hasSavedPrompt, setHasSavedPrompt] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUsing, setIsUsing] = useState(false);
  const [generationCount, setGenerationCount] = useState(0);
  const [preview, setPreview] = useState<GeneratedPreview | null>(null);
  const [error, setError] = useState("");
  const [promptNotice, setPromptNotice] = useState("");
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  function openPromptDialog() {
    if (disabled || isGenerating || isUsing) return;
    let storedPrompt: string | null = null;
    try {
      storedPrompt = window.localStorage.getItem(`${PROMPT_STORAGE_PREFIX}${contextKey}`);
    } catch {
      // The feature still works when browser storage is disabled.
    }
    if (storedPrompt?.trim()) {
      setPrompt(storedPrompt);
      setHasSavedPrompt(true);
    } else {
      setPrompt(defaultPrompt);
      setHasSavedPrompt(false);
    }
    setError("");
    setPromptNotice("");
    setDialogOpen(true);
  }

  function persistPrompt(value: string) {
    const normalized = value.trim();
    if (!normalized) return false;
    try {
      window.localStorage.setItem(`${PROMPT_STORAGE_PREFIX}${contextKey}`, normalized);
      setHasSavedPrompt(true);
      setPromptNotice("پرامپت برای دفعات بعد ذخیره شد.");
    } catch {
      setPromptNotice("ذخیرهٔ محلی در این مرورگر در دسترس نیست؛ همین پرامپت برای این نوبت استفاده می‌شود.");
    }
    return true;
  }

  function resetPrompt() {
    try {
      window.localStorage.removeItem(`${PROMPT_STORAGE_PREFIX}${contextKey}`);
    } catch {
      // Reset the in-memory prompt even if browser storage is disabled.
    }
    setPrompt(defaultPrompt);
    setHasSavedPrompt(false);
    setPromptNotice("پرامپت پیش‌فرض این بخش بازیابی شد.");
  }

  async function generate() {
    const submittedPrompt = prompt.trim();
    if (!submittedPrompt || submittedPrompt.length > MAX_PROMPT_LENGTH) {
      setError(`پرامپت باید بین ۱ تا ${MAX_PROMPT_LENGTH.toLocaleString("fa-IR")} نویسه باشد.`);
      return;
    }

    setIsGenerating(true);
    setError("");
    persistPrompt(submittedPrompt);
    let privateFileId: string | null = null;
    try {
      const variationInstruction = generationCount > 0
        ? "\n\nاین بازطراحی باید همچنان دقیقاً برای کاربرد توصیف‌شده مناسب باشد، اما نسبت به خروجی قبلی ترکیب‌بندی، زاویهٔ دید یا جزئیات صحنه را به‌شکل قابل‌مشاهده تغییر بده؛ تصویر قبلی را عیناً تکرار نکن."
        : "";
      const result = await api.ai.generateImage({
        prompt: `${submittedPrompt}${variationInstruction}`,
        width,
        height,
        requestKey: makeRequestKey(),
      });
      privateFileId = result.file.id;
      const blob = await api.ai.downloadFile(result.file.id);
      const mimeType = blob.type || result.file.mimeType || "image/png";
      if (!mimeType.startsWith("image/")) throw new Error("پاسخ تولید تصویر، فایل تصویری معتبر نبود.");
      const objectUrl = URL.createObjectURL(blob);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = objectUrl;
      setPreview({
        blob,
        objectUrl,
        mimeType,
        provider: result.provider,
        model: result.model,
        width: result.width,
        height: result.height,
      });
      setGenerationCount((count) => count + 1);
      setPromptNotice("پیش‌نمایش آماده است؛ تا زمانی که «استفاده در این بخش» را نزنید، در Media عمومی قرار نمی‌گیرد.");
    } catch (generationError) {
      setError(apiErrorMessage(generationError));
    } finally {
      if (privateFileId) {
        await api.ai.deleteFile(privateFileId).catch(() => undefined);
      }
      setIsGenerating(false);
    }
  }

  async function promoteGeneratedImage() {
    if (!preview || isUsing) return;
    setIsUsing(true);
    setError("");
    try {
      const file = new File(
        [preview.blob],
        `${safeFileStem(contextKey)}-${Date.now()}.${fileExtension(preview.mimeType)}`,
        { type: preview.mimeType },
      );
      // Promotion to the public Media library is deliberately explicit.
      const media = await api.media.upload(file);
      await onUse(media);
      setPromptNotice("تصویر در این بخش انتخاب شد.");
      setDialogOpen(false);
    } catch (useError) {
      setError(apiErrorMessage(useError));
    } finally {
      setIsUsing(false);
    }
  }

  const previewAspectClass = aspect === "landscape"
    ? "aspect-[4/3]"
    : aspect === "portrait"
      ? "aspect-[3/4]"
      : "aspect-square";
  const busy = isGenerating || isUsing;

  return (
    <div className="inline-flex flex-col gap-2">
      <button
        type="button"
        onClick={openPromptDialog}
        disabled={disabled || busy}
        aria-label={`${preview ? "بازطراحی" : "تولید"} تصویر برای ${contextTitle}`}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/5 font-body text-xs font-bold text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50 ${compact ? "px-2.5 py-2" : "px-3 py-2.5"}`}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : preview ? <RefreshCw className="h-4 w-4" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
        {isGenerating ? "در حال تولید…" : isUsing ? "در حال ثبت…" : preview ? "بازطراحی تصویر" : "تولید با هوش مصنوعی"}
      </button>

      {isGenerating && !preview && (
        <div className="w-full max-w-sm overflow-hidden rounded-xl border border-primary/30 bg-card p-2">
          <div className={`relative overflow-hidden rounded-lg bg-background ${previewAspectClass}`}>
            <GeneratingImageFrame generating label="در حال تولید تصویر" className="absolute inset-0" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">در حال تولید…</p>
        </div>
      )}

      {preview && (
        <div className="w-full max-w-sm overflow-hidden rounded-xl border border-primary/30 bg-card p-2">
          <div className={`relative overflow-hidden rounded-lg bg-background ${previewAspectClass}`}>
            <GeneratingImageFrame
              src={preview.objectUrl}
              alt={`پیش‌نمایش خصوصی تصویر تولیدشده برای ${contextTitle}`}
              generating={isGenerating}
              label="در حال تولید تصویر"
              className="absolute inset-0"
              imgClassName="object-contain"
            />
          </div>
          <p className="mt-2 truncate text-xs text-muted-foreground" dir="ltr">
            {preview.width}×{preview.height} · {preview.provider} · {preview.model}
          </p>
          <button
            type="button"
            onClick={() => void promoteGeneratedImage()}
            disabled={disabled || busy}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
          >
            {isUsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            استفاده در این بخش
          </button>
        </div>
      )}

      <Dialog.Root
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!busy) setDialogOpen(open);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/75" />
          <Dialog.Content
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              document.getElementById(promptId)?.focus();
            }}
            className="fixed left-1/2 top-1/2 z-[71] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-secondary/60 bg-card p-5 text-foreground shadow-2xl outline-none sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="font-display text-base font-black">تولید تصویر · {contextTitle}</Dialog.Title>
                <Dialog.Description className="mt-1 text-xs leading-5 text-muted-foreground">
                  پرامپت این بخش آماده است. پیش از هر تولید یا بازطراحی، متن را بررسی کنید؛ با زدن دکمهٔ تولید، همین متن برای providerهای فعال تصویر ارسال می‌شود.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button type="button" disabled={busy} aria-label="بستن پنجرهٔ تولید تصویر" className="rounded-lg p-2 text-muted-foreground hover:bg-secondary disabled:opacity-50">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            <label htmlFor={promptId} className="mb-2 block text-xs font-semibold">پرامپت قابل ویرایش</label>
            <textarea
              id={promptId}
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                setPromptNotice("");
              }}
              rows={8}
              maxLength={MAX_PROMPT_LENGTH}
              disabled={busy}
              dir="rtl"
              className="w-full resize-y rounded-xl border border-secondary/60 bg-background px-3 py-2.5 text-sm leading-6 text-foreground outline-none focus:border-primary disabled:opacity-60"
            />
            <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
              <span>{hasSavedPrompt ? "پرامپت سفارشی این بخش ذخیره شده است." : "نمایش پرامپت پیش‌فرض؛ می‌توانید ویرایش و ذخیره کنید."}</span>
              <span dir="ltr">{prompt.length}/{MAX_PROMPT_LENGTH}</span>
            </div>

            <p className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs leading-5 text-muted-foreground">
              تولید ممکن است از سهمیهٔ provider فعال استفاده کند. preview تا زمان انتخاب خصوصی می‌ماند؛ با «استفاده در این بخش» فایل از مسیر اعتبارسنجی Media به کتابخانهٔ عمومی سایت منتقل می‌شود.
            </p>
            {isGenerating && !preview && (
              <div className="mt-4 rounded-xl border border-primary/30 bg-background p-2">
                <div className={`relative overflow-hidden rounded-lg bg-card ${previewAspectClass}`}>
                  <GeneratingImageFrame generating label="در حال تولید تصویر" className="absolute inset-0" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">در حال تولید…</p>
              </div>
            )}
            {preview && (
              <div className="mt-4 rounded-xl border border-primary/30 bg-background p-2">
                <div className={`relative overflow-hidden rounded-lg bg-card ${previewAspectClass}`}>
                  <GeneratingImageFrame
                    src={preview.objectUrl}
                    alt={`پیش‌نمایش خصوصی تصویر تولیدشده برای ${contextTitle}`}
                    generating={isGenerating}
                    label="در حال تولید تصویر"
                    className="absolute inset-0"
                    imgClassName="object-contain"
                  />
                </div>
                <p className="mt-2 truncate text-xs text-muted-foreground" dir="ltr">
                  {preview.width}×{preview.height} · {preview.provider} · {preview.model}
                </p>
                <button
                  type="button"
                  onClick={() => void promoteGeneratedImage()}
                  disabled={busy || disabled}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
                >
                  {isUsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                  استفاده در این بخش
                </button>
              </div>
            )}
            {promptNotice && <p className="mt-3 text-xs text-primary" role="status" aria-live="polite">{promptNotice}</p>}
            {error && <p className="mt-3 text-xs text-destructive" role="alert">{error}</p>}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!prompt.trim()) {
                      setError("پرامپت خالی را نمی‌توان ذخیره کرد.");
                      return;
                    }
                    persistPrompt(prompt);
                  }}
                  disabled={busy || !prompt.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-secondary/70 px-3 py-2 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" /> ذخیرهٔ پرامپت
                </button>
                <button
                  type="button"
                  onClick={resetPrompt}
                  disabled={busy || !hasSavedPrompt}
                  className="rounded-lg px-3 py-2 text-xs text-muted-foreground hover:text-primary disabled:opacity-40"
                >
                  پیش‌فرض
                </button>
              </div>
              <button
                type="button"
                onClick={() => void generate()}
                disabled={busy || !prompt.trim() || prompt.length > MAX_PROMPT_LENGTH}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                {isGenerating ? "در حال تولید…" : generationCount ? "تأیید و بازطراحی" : "تأیید و تولید تصویر"}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
