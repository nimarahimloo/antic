"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { api } from "@/api";
import { mediaUrl } from "@/lib/mediaUrl";
import { analyzeTemplate, materialProfile, renderPhoto } from "@/components/catalog/photo/photoRenderer";
import { OptimizedImage } from "@/components/ui/image";

type ModelLike = {
  image?: unknown;
  install_image?: unknown;
  name?: unknown;
  code?: unknown;
  material?: unknown;
  category_slug?: unknown;
  subcategory?: unknown;
  curtain_style?: unknown;
  style?: unknown;
};

type Template = { style?: unknown; image?: unknown };

let renderTemplatesRequest: Promise<Template[]> | null = null;
const imageRequests = new Map<string, Promise<HTMLImageElement>>();

function getRenderTemplates() {
  if (!renderTemplatesRequest) {
    renderTemplatesRequest = api.entities.RenderTemplate.list("-updated_date", 200)
      .then((rows) => Array.isArray(rows) ? rows as Template[] : [])
      .catch((error) => {
        renderTemplatesRequest = null;
        throw error;
      });
  }
  return renderTemplatesRequest;
}

export function preloadCurtainRenderTemplates() {
  void getRenderTemplates().catch(() => undefined);
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function styleKeys(model: ModelLike) {
  return [model.category_slug, model.subcategory, model.curtain_style, model.style]
    .map(text)
    .filter(Boolean)
    .map((value) => value.toLowerCase());
}

function findTemplate(templates: Template[], model: ModelLike) {
  const keys = styleKeys(model);
  return templates.find((template) => {
    const style = text(template.style).toLowerCase();
    return style && keys.some((key) => key === style || key.replace(/[\s_-]/g, "") === style.replace(/[\s_-]/g, ""));
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageRequests.get(src);
  if (cached) return cached;
  const request = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("بارگذاری تصویر رندر ناموفق بود"));
    image.src = src;
  });
  imageRequests.set(src, request);
  request.catch(() => imageRequests.delete(src));
  if (imageRequests.size > 8) {
    const oldestKey = imageRequests.keys().next().value;
    if (oldestKey) imageRequests.delete(oldestKey);
  }
  return request;
}

export default function LiveChromaPreview({ model, publicMode = false }: { model: ModelLike; publicMode?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const revision = useRef(0);
  const [state, setState] = useState<"loading" | "ready" | "fallback" | "error">("loading");
  const [message, setMessage] = useState("");
  const fabricSrc = text(model.image) ? mediaUrl(text(model.image)) : "";
  const fallbackSrc = text(model.install_image) ? mediaUrl(text(model.install_image)) : fabricSrc;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fabricSrc) {
      setState("fallback");
      setMessage("تصویر پارچه برای رندر این مدل ثبت نشده است.");
      return;
    }

    const current = ++revision.current;
    setState("loading");
    setMessage("");
    const fabricRequest = loadImage(fabricSrc);
    void fabricRequest.catch(() => undefined);

    (async () => {
      try {
        const templates = await getRenderTemplates();
        const template = findTemplate(templates, model);
        const templateSrc = template?.image ? mediaUrl(text(template.image)) : "";
        if (!templateSrc) throw new Error("قالب سبز مناسب این مدل پیدا نشد.");

        const [photo, fabric] = await Promise.all([loadImage(templateSrc), fabricRequest]);
        if (current !== revision.current) return;
        const info = analyzeTemplate(photo);
        if (info.coverage < 0.03) throw new Error("قالب سبز ناحیه‌ی پرده‌ی قابل تشخیص ندارد.");
        const profile = materialProfile(text(model.material));
        renderPhoto(canvas, photo, fabric, info, text(model.material) || "cotton", profile.tile);
        if (current === revision.current) setState("ready");
      } catch (error) {
        if (current !== revision.current) return;
        setState(fallbackSrc ? "fallback" : "error");
        setMessage(error instanceof Error ? error.message : "رندر زنده در دسترس نیست.");
      }
    })();

    return () => {
      revision.current += 1;
      // renderPhoto owns and releases its shader/texture resources; keep the
      // canvas context alive so changing models on mobile can reuse it.
      canvas.width = 1;
      canvas.height = 1;
    };
  }, [fabricSrc, fallbackSrc, model]);

  if (state === "fallback" || state === "error") {
    return (
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-card sm:aspect-[4/5]">
        {fallbackSrc ? (
          <OptimizedImage
            src={fallbackSrc}
            alt={text(model.name) || text(model.code) || "پرده"}
            fill
            sizes="(max-width: 1024px) 100vw, 420px"
            className="object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-xs text-muted-foreground">
            {publicMode ? "پیش‌نمایش تصویری برای این مدل به‌زودی تکمیل می‌شود." : message}
          </div>
        )}
        {!publicMode && message && fallbackSrc && (
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-[hsl(var(--background))/0.65] px-3 py-2 text-center text-xs leading-5 text-white">{message}</div>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-card sm:aspect-[4/5]">
      <canvas ref={canvasRef} className="h-full w-full object-contain" aria-label="پیش‌نمایش زنده پارچه روی قالب پرده" />
      {state === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/90 text-xs text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>در حال نشاندن طبیعی پارچه روی قالب…</span>
        </div>
      )}
      {state === "ready" && (
        <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--background))/0.55] px-3 py-1.5 text-xs text-white backdrop-blur-sm">
          <Sparkles className="h-3 w-3 text-primary" /> رندر زنده
        </div>
      )}
    </div>
  );
}
