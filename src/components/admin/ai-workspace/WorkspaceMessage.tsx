"use client";

import { useEffect, useState } from "react";
import {
  isFileUIPart,
  isTextUIPart,
  isToolUIPart,
  type UIMessage,
} from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, FileImage, Loader2, Paperclip, User, Wrench } from "lucide-react";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { OptimizedImage } from "@/components/ui/image";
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
        <FileImage className="h-6 w-6" />
      </div>
    );
  }
  if (!src) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-xl bg-secondary/30",
          className,
        )}
      >
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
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

function ToolPart({ part }: { part: WorkspaceToolPart }) {
  const state = part.state;
  const status =
    state === "output-available"
      ? "انجام شد"
      : state === "output-error" || state === "output-denied"
        ? "خطا"
        : state === "input-available"
          ? "آمادهٔ اجرا"
          : "در حال اجرا";
  const details =
    state === "output-available"
      ? part.output
      : state === "output-error"
        ? part.errorText
        : part.input;
  const toolName =
    part.toolName || part.type.replace(/^tool-/, "").replace(/^dynamic-tool$/, "tool");

  return (
    <details dir="rtl" className="my-2 overflow-hidden rounded-xl border border-primary/20 bg-primary/5">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-primary">
        <Wrench className="h-3.5 w-3.5" />
        <span className="font-semibold">{toolName}</span>
        <span className="text-muted-foreground">· {status}</span>
      </summary>
      {details !== undefined ? (
        <pre className="max-h-64 max-w-full overflow-auto whitespace-pre-wrap break-words border-t border-primary/15 bg-background px-3 py-2 text-sm font-mono text-right text-muted-foreground">
          {JSON.stringify(details, null, 2)}
        </pre>
      ) : null}
    </details>
  );
}

export function WorkspaceMessage({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  return (
    <article
      dir="rtl"
      className={cn(
        "flex min-w-0 gap-3 py-4",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser
            ? "bg-secondary text-secondary-foreground"
            : "bg-primary/15 text-primary",
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={cn(
          "min-w-0 max-w-[86%] flex-1 space-y-2 break-words rounded-2xl px-4 py-3 text-right [overflow-wrap:anywhere]",
          isUser
            ? "bg-secondary/70 text-foreground"
            : "border border-secondary/50 bg-card text-card-foreground",
        )}
      >
        {message.parts.map((part, index) => {
          if (isTextUIPart(part)) {
            if (!part.text.trim()) return null;
            if (isUser) {
              return (
                <p
                  key={`${message.id}-text-${index}`}
                  className="whitespace-pre-wrap break-words text-sm leading-7 [overflow-wrap:anywhere]"
                >
                  {part.text}
                </p>
              );
            }
            return (
              <div
                key={`${message.id}-text-${index}`}
                className="workspace-markdown min-w-0 text-sm leading-7 [overflow-wrap:anywhere] [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:whitespace-pre-wrap [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto"
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown>
              </div>
            );
          }

          if (isFileUIPart(part)) {
            const fileId = fileIdFromUrl(part.url);
            const isImage = part.mediaType.startsWith("image/");
            return (
              <div
                key={`${message.id}-file-${index}`}
                className="rounded-xl border border-secondary/50 bg-background/40 p-2"
              >
                {isImage ? (
                  <PrivateImage
                    url={part.url}
                    alt={part.filename || "پیوست تصویر"}
                    className="h-48 w-full max-w-sm rounded-lg"
                  />
                ) : null}
                <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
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
                      className="text-primary hover:text-primary/80"
                    >
                      دریافت
                    </button>
                  ) : null}
                </div>
              </div>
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

          return null;
        })}
      </div>
    </article>
  );
}
