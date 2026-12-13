"use client";

import { useEffect, useRef, useState } from "react";
import {
  isFileUIPart,
  isTextUIPart,
  isToolUIPart,
  type FileUIPart,
  type UIMessage,
} from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bot,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Loader2,
  Paperclip,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { OptimizedImage } from "@/components/ui/image";
import { GeneratingImageFrame } from "@/components/ui/GeneratingImageFrame";
import type { AIWorkspaceFile } from "@/types/ai-workspace";

function fileIdFromUrl(url: string) {
  return url.match(/\/api\/ai\/files\/([A-Za-z0-9_-]+)/)?.[1] || null;
}

export function PrivateImage({
  url,
  alt,
  className,
}: {
  url: string;
  alt: string;
  className?: string;
}) {
  const directUrl = url.startsWith("data:") || url.startsWith("blob:") ? url : null;
  const fileId = fileIdFromUrl(url);
  const [loaded, setLoaded] = useState<{ url: string; src: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (directUrl || !fileId) return;

    let active = true;
    let objectUrl: string | null = null;
    void api.ai
      .downloadFile(fileId)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ url, src: objectUrl });
      })
      .catch(() => {
        if (active) setFailedUrl(url);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [directUrl, fileId, url]);

  const src = directUrl || (loaded?.url === url ? loaded.src : null);
  const failed = !directUrl && (!fileId || failedUrl === url);

  if (failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-xl bg-secondary/40 text-xs text-muted-foreground",
          className,
        )}
      >
        <FileImage className="h-6 w-6" aria-hidden />
      </div>
    );
  }
  if (!src) {
    // Callers without an explicit height/aspect (chat attachments) still
    // need a visible tile while the bytes arrive.
    const needsMinHeight = !/(^|\s)(h-\d|aspect-)/.test(className || "");
    return (
      <GeneratingImageFrame
        generating
        label="در حال بارگذاری تصویر"
        className={cn(className, needsMinHeight && "min-h-40")}
      />
    );
  }
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      width={800}
      height={450}
      sizes="(max-width: 640px) 100vw, 32rem"
      className={cn("object-cover", className)}
    />
  );
}

export async function downloadWorkspaceFile(file: AIWorkspaceFile) {
  const blob = await api.ai.downloadFile(file.id);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name || `workspace-${file.id}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

type WorkspaceToolPart = {
  type: string;
  toolName?: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
};

const TOOL_STATE_LABELS: Record<string, string> = {
  "output-available": "انجام شد",
  "output-error": "خطا",
  "output-denied": "رد شد",
  "input-available": "در حال اجرا",
  "input-streaming": "در حال آماده‌سازی",
};

function ToolPart({ part }: { part: WorkspaceToolPart }) {
  const state = part.state || "";
  const isDone = state === "output-available";
  const isError = state === "output-error" || state === "output-denied";
  const details = isDone
    ? part.output
    : state === "output-error"
      ? part.errorText
      : part.input;
  const toolName =
    part.toolName || part.type.replace(/^tool-/, "").replace(/^dynamic-tool$/, "tool");

  return (
    <details
      dir="rtl"
      className={cn(
        "my-2 overflow-hidden rounded-xl border",
        isError
          ? "border-destructive/25 bg-destructive/5"
          : "border-primary/20 bg-primary/5",
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-primary [&::-webkit-details-marker]:hidden">
        <Wrench className="h-3.5 w-3.5" aria-hidden />
        <span dir="ltr" className="truncate font-mono text-[11px]">
          {toolName}
        </span>
        <span
          className={cn(
            "ms-auto flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px]",
            isError
              ? "bg-destructive/10 text-destructive"
              : isDone
                ? "bg-emerald-500/10 text-emerald-400"
                : "bg-secondary/70 text-muted-foreground",
          )}
        >
          {!isDone && !isError ? (
            <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
          ) : null}
          {TOOL_STATE_LABELS[state] || "در حال اجرا"}
        </span>
      </summary>
      {details !== undefined ? (
        <pre className="max-h-64 max-w-full overflow-auto whitespace-pre-wrap break-words border-t border-primary/15 bg-background px-3 py-2 text-right font-mono text-[11px] leading-6 text-muted-foreground [overflow-wrap:anywhere]">
          {typeof details === "string" ? details : JSON.stringify(details, null, 2)}
        </pre>
      ) : null}
    </details>
  );
}

function CopyMessageButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  if (!text.trim()) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          if (timerRef.current !== null) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => setCopied(false), 1800);
        } catch {
          setCopied(false);
        }
      }}
      className="flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground"
      aria-label={copied ? "کپی شد" : "کپی پاسخ"}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
      {copied ? "کپی شد" : "کپی"}
    </button>
  );
}

function MessageFilePart({
  part,
  messageId,
  index,
}: {
  part: FileUIPart;
  messageId: string;
  index: number;
}) {
  const fileId = fileIdFromUrl(part.url);
  const isImage = part.mediaType.startsWith("image/");
  return (
    <div
      key={`${messageId}-file-${index}`}
      className="overflow-hidden rounded-2xl border border-border/50 bg-background/40"
    >
      {isImage ? (
        <PrivateImage
          url={part.url}
          alt={part.filename || "پیوست تصویر"}
          className="max-h-72 w-full max-w-sm rounded-none sm:min-w-64"
        />
      ) : null}
      <div className="flex items-center justify-between gap-3 px-3 py-2 text-[11px]">
        <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
          {isImage ? (
            <FileImage className="h-3.5 w-3.5 shrink-0" aria-hidden />
          ) : (
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
          )}
          <span className="truncate">{part.filename || "فایل پیوست"}</span>
        </span>
        {fileId ? (
          <button
            type="button"
            onClick={() =>
              void downloadWorkspaceFile({
                id: fileId,
                name: part.filename || "پیوست",
                mimeType: part.mediaType,
                size: 0,
                url: part.url,
                kind: "input",
                createdAt: new Date().toISOString(),
              })
            }
            className="flex shrink-0 items-center gap-1 text-primary hover:text-primary/80"
          >
            <Download className="h-3 w-3" aria-hidden />
            دریافت
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function WorkspaceMessage({
  message,
  isStreaming = false,
  isLast = false,
  onRegenerate,
}: {
  message: UIMessage;
  isStreaming?: boolean;
  isLast?: boolean;
  onRegenerate?: () => void;
}) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const text = message.parts
    .filter(isTextUIPart)
    .map((part) => part.text)
    .join("\n\n");

  if (isSystem) {
    return (
      <div className="py-2 text-center text-[11px] leading-6 text-muted-foreground">
        {text || "پیام سیستمی"}
      </div>
    );
  }

  if (isUser) {
    return (
      <article
        dir="rtl"
        className="flex min-w-0 justify-end py-3"
        aria-label="پیام شما"
      >
        <div className="flex min-w-0 max-w-[88%] flex-col items-end gap-2 rounded-3xl rounded-bl-md bg-secondary/70 px-4 py-3 text-right text-foreground shadow-sm sm:max-w-[80%]">
          {message.parts.map((part, index) => {
            if (isTextUIPart(part)) {
              if (!part.text.trim()) return null;
              return (
                <p
                  key={`${message.id}-text-${index}`}
                  className="whitespace-pre-wrap break-words text-[14px] leading-7 [overflow-wrap:anywhere]"
                >
                  {part.text}
                </p>
              );
            }

            if (isFileUIPart(part)) {
              return (
                <MessageFilePart
                  key={`${message.id}-file-${index}`}
                  part={part}
                  messageId={message.id}
                  index={index}
                />
              );
            }

            return null;
          })}
        </div>
      </article>
    );
  }

  return (
    <article
      dir="rtl"
      className="group/message flex min-w-0 gap-3 py-4"
      aria-label="پاسخ دستیار"
    >
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[hsl(var(--gold-light))] via-[hsl(var(--gold))] to-[hsl(var(--gold-dark))] text-[hsl(var(--primary-foreground))] shadow-[0_6px_20px_-10px_hsl(var(--gold)/0.8)]">
        <Bot className="h-4 w-4" aria-hidden />
      </span>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="font-display text-xs font-bold text-foreground">
            دستیار پرده
          </span>
          <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-medium text-emerald-400">
            Free
          </span>
        </div>

        <div className="space-y-2">
          {message.parts.map((part, index) => {
            if (isTextUIPart(part)) {
              if (!part.text.trim()) return null;
              const isLastTextPart =
                index ===
                message.parts.reduce(
                  (last, item, itemIndex) =>
                    isTextUIPart(item) && item.text.trim() ? itemIndex : last,
                  -1,
                );
              return (
                <div
                  key={`${message.id}-text-${index}`}
                  className="workspace-markdown min-w-0 text-[15px] leading-8 [overflow-wrap:anywhere] [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:whitespace-pre-wrap [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto"
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {part.text}
                  </ReactMarkdown>
                  {isStreaming && isLast && isLastTextPart ? (
                    <span
                      className="ms-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-full bg-primary align-middle motion-reduce:animate-none"
                      aria-hidden
                    />
                  ) : null}
                </div>
              );
            }

            if (isFileUIPart(part)) {
              return (
                <MessageFilePart
                  key={`${message.id}-file-${index}`}
                  part={part}
                  messageId={message.id}
                  index={index}
                />
              );
            }

            if (isToolUIPart(part)) {
              return (
                <ToolPart
                  key={`${message.id}-tool-${index}`}
                  part={part as WorkspaceToolPart}
                />
              );
            }

            if (part.type === "source-url") {
              return (
                <a
                  key={`${message.id}-source-${index}`}
                  href={part.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-8 items-center gap-1.5 rounded-lg border border-border/50 bg-background/40 px-2 py-1 text-[11px] text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">{part.title || part.url}</span>
                </a>
              );
            }

            if (part.type === "source-document") {
              return (
                <span
                  key={`${message.id}-source-doc-${index}`}
                  className="flex min-h-8 items-center gap-1.5 rounded-lg border border-border/50 bg-background/40 px-2 py-1 text-[11px] text-muted-foreground"
                >
                  <Paperclip className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">{part.title || part.filename}</span>
                </span>
              );
            }

            return null;
          })}
        </div>

        {isStreaming && isLast ? (
          <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="flex gap-1" aria-hidden>
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary/70 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary/40" />
            </span>
            در حال نوشتن…
          </div>
        ) : (
          <div className="mt-1.5 flex items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover/message:opacity-100 sm:group-focus-within/message:opacity-100">
            <CopyMessageButton text={text} />
            {isLast && onRegenerate ? (
              <button
                type="button"
                onClick={onRegenerate}
                className="flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground"
                aria-label="تولید دوبارهٔ پاسخ"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                دوباره
              </button>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}
