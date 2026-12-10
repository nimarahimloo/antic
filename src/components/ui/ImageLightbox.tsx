"use client";

import { ExternalLink, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export interface LightboxImage {
  src: string;
  alt: string;
  caption?: string;
}

interface ImageLightboxProps {
  image: LightboxImage | null;
  onClose: () => void;
}

/**
 * Full-size image preview. Rendered through a Radix portal so it escapes the
 * page transition wrapper's transform (a transformed ancestor turns
 * `position: fixed` dialogs into page-height containers and pushes them
 * off-screen).
 */
export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  return (
    <Dialog
      open={Boolean(image)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[min(96vw,1400px)] gap-0 overflow-hidden border-secondary/60 bg-background p-0"
      >
        {image ? (
          <div className="flex min-h-0 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-secondary/60 px-3 py-2.5 sm:px-4">
              <DialogTitle className="min-w-0 truncate font-body text-sm font-bold text-foreground">
                {image.caption || image.alt}
              </DialogTitle>
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={image.src}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-body text-xs text-muted-foreground hover:text-primary"
                  title="باز کردن اندازهٔ اصلی در تب جدید"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">اندازهٔ اصلی</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  aria-label="بستن تصویر"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 items-center justify-center overflow-hidden bg-black/50 p-2 sm:p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- full-size preview must not be cropped or opacity-gated by the optimizer */}
              <img
                src={image.src}
                alt={image.alt}
                className="max-h-[calc(92dvh-4.5rem)] w-auto max-w-full object-contain"
                loading="eager"
              />
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
