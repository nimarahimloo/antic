"use client";

import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export interface PreviewItem {
  label: string;
  value: ReactNode;
  wide?: boolean;
}

interface RecordPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  imageUrl?: string | null;
  galleryUrls?: string[];
  items: PreviewItem[];
  onEdit?: () => void;
  onDelete?: () => void;
}

/**
 * Compact read-only preview for any admin record. Sized to fit a
 * phone viewport without scrolling: capped image height, fields in
 * a two-column grid, small footer actions.
 */
export function RecordPreviewDialog({
  open,
  onOpenChange,
  title,
  imageUrl,
  galleryUrls = [],
  items,
  onEdit,
  onDelete,
}: RecordPreviewDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="admin-shell fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-secondary/60 bg-card p-3 text-foreground outline-none sm:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <Dialog.Title className="min-w-0 truncate font-display text-sm font-black text-foreground">
              {title}
            </Dialog.Title>
            <Dialog.Description className="sr-only">پیش‌نمایش رکورد</Dialog.Description>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="بستن پیش‌نمایش"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {imageUrl ? (
            <div className="relative mb-2.5 aspect-[16/10] max-h-52 w-full overflow-hidden rounded-xl border border-secondary/60">
              <OptimizedImage
                src={imageUrl}
                alt=""
                fill
                className="object-cover"
                sizes="(max-width: 640px) 100vw, 512px"
              />
            </div>
          ) : null}

          {galleryUrls.length ? (
            <div className="mb-2.5 grid grid-cols-5 gap-1.5">
              {galleryUrls.slice(0, 15).map((url, i) => (
                <div
                  key={`${url}-${i}`}
                  className="relative aspect-square overflow-hidden rounded-lg border border-secondary/60"
                >
                  <OptimizedImage src={url} alt="" fill className="object-cover" sizes="96px" />
                </div>
              ))}
            </div>
          ) : null}

          {items.length ? (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              {items.map((item, i) => (
                <div key={i} className={cn("min-w-0", item.wide && "col-span-2")}>
                  <dt className="font-body text-[10px] leading-4 text-muted-foreground">{item.label}</dt>
                  <dd className="mt-0.5 break-words font-body text-xs leading-5 text-foreground">{item.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="mt-3 flex items-center gap-2 border-t border-secondary/60 pt-2.5">
            {onEdit ? (
              <button type="button" onClick={onEdit} className="btn-gold min-h-9 px-4 py-1.5 text-xs">
                ویرایش
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex min-h-9 items-center rounded-lg px-3 font-body text-xs text-destructive transition-colors hover:bg-destructive/10"
              >
                حذف
              </button>
            ) : null}
            <Dialog.Close asChild>
              <button type="button" className="btn-ghost-gold ms-auto min-h-9 px-4 py-1.5 text-xs">
                بستن
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
