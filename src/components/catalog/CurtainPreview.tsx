"use client";

import LiveChromaPreview from "@/components/catalog/LiveChromaPreview";
import { OptimizedImage } from "@/components/ui/image";
import { mediaUrl } from "@/lib/mediaUrl";

function RoomShell({ children }: { children: React.ReactNode }) {
  return <div className="relative overflow-hidden rounded-2xl border border-secondary/60 bg-[#e8e3da] shadow-[0_12px_40px_rgba(0,0,0,0.12)]">{children}</div>;
}

interface Fabric {
  install_image?: string;
  image?: string;
  name?: string;
  code?: string;
  material?: string;
  category_slug?: string;
  subcategory?: string;
  curtain_style?: string;
  style?: string;
}

interface CurtainPreviewProps {
  fabric: Fabric;
  publicMode?: boolean;
}

export default function CurtainPreview({ fabric, publicMode = false }: CurtainPreviewProps) {
  const hasFabric = Boolean(fabric?.image);
  const installSrc = fabric?.install_image ? mediaUrl(fabric.install_image) : null;

  return (
    <div id="curtain-render-preview">
      {!publicMode && <p className="mb-2 font-display text-xs font-bold text-primary">{hasFabric ? "پیش‌نمایش زنده" : "نمای نصب"}</p>}
      <RoomShell>
        {hasFabric ? (
          <LiveChromaPreview model={fabric} />
        ) : installSrc ? (
          <div className="relative aspect-[3/4] sm:aspect-[4/5]">
            <OptimizedImage
              src={installSrc}
              alt={fabric?.name || fabric?.code || "پرده"}
              fill
              sizes="(max-width: 1024px) 100vw, 420px"
              className="object-contain"
            />
          </div>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center px-6 text-center">
            <p className="font-body text-xs text-muted-foreground">تصویری برای نمایش موجود نیست</p>
          </div>
        )}
      </RoomShell>
      {!publicMode && (
        <p className="mt-2 text-center text-[11px] leading-5 text-muted-foreground">
          {hasFabric ? "پارچه‌ی ثبت‌شده‌ی مدل روی قالب سبز رندر می‌شود" : installSrc ? "نمای نصب ذخیره‌شده‌ی این مدل" : ""}
        </p>
      )}
    </div>
  );
}
