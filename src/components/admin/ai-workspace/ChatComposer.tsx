"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowUp,
  FileText,
  Loader2,
  Paperclip,
  Square,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PrivateImage } from "./WorkspaceMessage";
import {
  ACCEPTED_WORKSPACE_FILE_MIME_TYPES,
  ACCEPTED_WORKSPACE_FILE_TYPES,
  type PendingAttachment,
} from "./types";

type ChatComposerProps = {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  attachments: PendingAttachment[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (key: string) => void;
  isStreaming: boolean;
  sendingFiles: boolean;
  onStop: () => void;
  disabled: boolean;
  disabledMessage?: string;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
};

export function ChatComposer({
  input,
  onInputChange,
  onSubmit,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  isStreaming,
  sendingFiles,
  onStop,
  disabled,
  disabledMessage,
  textareaRef,
}: ChatComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "0px";
    const next = Math.min(element.scrollHeight, 200);
    element.style.height = `${Math.max(next, 24)}px`;
  }, [input, textareaRef]);

  const canSend =
    !disabled && !sendingFiles && Boolean(input.trim() || attachments.length);

  function handleDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    if (event.dataTransfer.files?.length) {
      onAddFiles(event.dataTransfer.files);
    }
  }

  return (
    <div className="relative z-20 shrink-0 bg-gradient-to-t from-background via-background/95 to-transparent px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-5 sm:px-6">
      <form
        onSubmit={onSubmit}
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepthRef.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          event.preventDefault();
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) setDragging(false);
        }}
        onDrop={handleDrop}
        className="mx-auto w-full max-w-3xl"
      >
        {disabled && disabledMessage ? (
          <div className="mb-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-5 text-amber-200">
            {disabledMessage}
          </div>
        ) : null}

        {attachments.length ? (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((attachment) => (
              <div
                key={attachment.key}
                className="flex items-center gap-2 rounded-2xl border border-border/60 bg-card/90 py-1.5 pl-2.5 pr-1.5 shadow-sm"
              >
                {attachment.preview ? (
                  <PrivateImage
                    url={attachment.preview}
                    alt={attachment.file.name}
                    className="h-9 w-9 rounded-xl"
                  />
                ) : (
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary/70 text-muted-foreground">
                    <FileText className="h-4 w-4" aria-hidden />
                  </span>
                )}
                <span className="max-w-36 truncate text-[11px] text-foreground/90">
                  {attachment.file.name}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(attachment.key)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  aria-label={`حذف پیوست ${attachment.file.name}`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div
          className={cn(
            "relative rounded-[26px] border bg-card/95 shadow-[0_20px_60px_-28px_rgba(0,0,0,0.85)] backdrop-blur transition-colors",
            dragging
              ? "border-primary/70 ring-2 ring-primary/10"
              : "border-border/70 focus-within:border-primary/30 focus-within:ring-1 focus-within:ring-primary/10",
          )}
        >
          {dragging ? (
            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[26px] border-2 border-dashed border-primary/60 bg-background/90 text-xs font-semibold text-primary">
              فایل‌ها را برای پیوست رها کنید
            </div>
          ) : null}

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_WORKSPACE_FILE_TYPES}
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files) onAddFiles(event.target.files);
              event.target.value = "";
            }}
          />

          <label htmlFor="workspace-chat-input" className="sr-only">
            پیام به دستیار هوش مصنوعی
          </label>
          <textarea
            id="workspace-chat-input"
            ref={textareaRef}
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            onPaste={(event) => {
              const files = Array.from(event.clipboardData.files).filter((file) =>
                ACCEPTED_WORKSPACE_FILE_MIME_TYPES.has(file.type),
              );
              if (files.length) {
                event.preventDefault();
                onAddFiles(files);
              }
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            disabled={disabled}
            enterKeyHint="send"
            placeholder={
              disabled
                ? "برای شروع، ابتدا یک ارائه‌دهنده هوش مصنوعی متصل کنید…"
                : "پیام خود را بنویسید…"
            }
            className="max-h-[200px] min-h-7 w-full resize-none bg-transparent px-4 pb-11 pt-3.5 text-[15px] leading-7 text-foreground outline-none placeholder:text-muted-foreground/65 disabled:cursor-not-allowed"
          />

          <div className="absolute inset-x-2.5 bottom-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isStreaming || attachments.length >= 4}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-35"
              aria-label="افزودن پیوست"
              title="افزودن تصویر، PDF یا فایل متنی"
            >
              <Paperclip className="h-[18px] w-[18px]" aria-hidden />
            </button>

            <span className="hidden select-none items-center gap-1 text-[10px] text-muted-foreground/70 sm:flex">
              <kbd className="rounded border border-border/60 bg-background/60 px-1 font-body">
                Enter
              </kbd>
              ارسال
              <span aria-hidden>·</span>
              <kbd className="rounded border border-border/60 bg-background/60 px-1 font-body">
                Shift+Enter
              </kbd>
              خط جدید
            </span>

            <span className="flex-1" />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="flex h-9 items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 text-[11px] font-semibold text-foreground transition hover:border-primary/50 hover:text-primary"
                aria-label="توقف پاسخ دستیار"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden />
                توقف
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSend}
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all",
                  canSend
                    ? "bg-primary text-primary-foreground shadow-[0_8px_24px_-10px_hsl(var(--primary)/0.9)] hover:bg-primary/90 active:scale-95"
                    : "cursor-not-allowed bg-secondary text-muted-foreground/60",
                )}
                aria-label="ارسال پیام"
              >
                {sendingFiles ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <ArrowUp className="h-4 w-4" aria-hidden />
                )}
              </button>
            )}
          </div>
        </div>

        <p className="mt-2 hidden text-center text-[10px] text-muted-foreground/65 sm:block">
          حداکثر ۴ پیوست · هر فایل تا ۱۲ مگابایت · فایل‌ها خصوصی ذخیره می‌شوند
        </p>
      </form>
    </div>
  );
}
