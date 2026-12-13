"use client";

import { useMemo } from "react";
import { ExternalLink } from "lucide-react";
import { resolveStyle } from "@/lib/curtainStyleResolve";
import { OptimizedImage } from "@/components/ui/image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

interface CurtainModelRow {
  id: string;
  code: string;
  name: string;
  image?: string;
  install_image?: string;
  install_status?: string;
  install_score?: number | null;
  install_review?: string;
  category_slug?: string;
  categorySlug?: string;
  subcategory?: string;
  fabric?: string;
}

interface RenderCompareDialogProps {
  model: CurtainModelRow | null;
  onClose: () => void;
}

function ImagePanel({
  src,
  alt,
  caption,
  accent,
  unoptimized,
}: {
  src: string;
  alt: string;
  caption: string;
  accent?: boolean;
  /** Install renders are auth-guarded; skip the optimizer (see InstallReviewManager). */
  unoptimized?: boolean;
}) {
  return (
    <figure
      className={`rounded-xl border bg-background p-2 ${
        accent ? "border-primary/40" : "border-secondary/60"
      }`}
    >
      <figcaption
        className={`mb-1.5 font-body text-xs font-bold ${
          accent ? "text-primary" : "text-foreground"
        }`}
      >
        {caption}
      </figcaption>
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-black/20">
        <OptimizedImage
          src={src}
          alt={alt}
          fill
          priority
          unoptimized={unoptimized}
          objectFit="contain"
          className=""
          sizes="(max-width: 768px) 100vw, 45vw"
        />
      </div>
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        className="mt-1.5 inline-flex min-h-8 items-center gap-1 font-body text-xs text-muted-foreground hover:text-primary"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        اندازهٔ اصلی
      </a>
    </figure>
  );
}

export default function RenderCompareDialog({ model, onClose }: RenderCompareDialogProps) {
  const style = useMemo(() => {
    if (!model) return "drape";
    return resolveStyle({
      category_slug: model.category_slug || model.categorySlug,
      subcategory: model.subcategory,
      name: model.name,
      code: model.code,
      fabric: model.fabric,
    });
  }, [model]);

  const catSlug = String(model?.category_slug || model?.categorySlug || "").toLowerCase();

  return (
    <Dialog
      open={Boolean(model)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] max-w-5xl overflow-y-auto">
        {model ? (
          <>
            <div className="pe-10">
              <DialogTitle className="font-body text-sm font-bold text-primary">
                مقایسهٔ پارچه و نمای تولیدشده · {model.code}
              </DialogTitle>
              <DialogDescription className="mt-1 font-body text-xs leading-5 text-muted-foreground">
                {model.name}
                {catSlug ? (
                  <>
                    {" "}
                    · دسته: <strong>{catSlug}</strong>
                  </>
                ) : null}
                {" "}· سبک تشخیص‌داده‌شده: <strong>{style}</strong>
              </DialogDescription>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {model.install_image ? (
                <ImagePanel
                  src={model.install_image}
                  alt={`رندر ${model.code}`}
                  caption="نمای تولیدشده از همین پارچه"
                  accent
                  unoptimized
                />
              ) : (
                <figure className="rounded-xl border border-primary/40 bg-background p-2">
                  <figcaption className="mb-1.5 font-body text-xs font-bold text-primary">
                    نمای تولیدشده
                  </figcaption>
                  <p className="flex aspect-[4/3] items-center justify-center rounded-lg bg-secondary/20 text-xs text-muted-foreground">
                    هنوز رندری برای این پارچه ساخته نشده است.
                  </p>
                </figure>
              )}

              {model.image ? (
                <ImagePanel
                  src={model.image}
                  alt={`پارچه ${model.code}`}
                  caption="پارچهٔ اصلی (تنها ورودی تصویری رندر)"
                />
              ) : (
                <figure className="rounded-xl border border-secondary/60 bg-background p-2">
                  <figcaption className="mb-1.5 font-body text-xs font-bold text-foreground">
                    پارچهٔ اصلی
                  </figcaption>
                  <p className="flex aspect-[4/3] items-center justify-center rounded-lg bg-secondary/20 text-xs text-muted-foreground">
                    تصویر پارچه ثبت نشده است.
                  </p>
                </figure>
              )}
            </div>

            <p className="rounded-xl border border-secondary/60 bg-background p-3 font-body text-xs leading-6 text-muted-foreground">
              این نما فقط از <strong>تصویر پارچهٔ همین مدل</strong> روی قالب سبز دسته ساخته
              می‌شود.
            </p>

            {model.install_review && (
              <p className="rounded-xl border border-secondary/60 bg-background p-3 font-body text-xs leading-6 text-muted-foreground">
                گزارش بازبین: {model.install_review}
                {model.install_score != null && ` · امتیاز ${model.install_score} از ۱۰`}
              </p>
            )}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
