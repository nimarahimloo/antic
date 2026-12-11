"use client";

import { useState } from "react";
import { ChevronDown, Upload, Loader2, Image as ImageIcon, Image as LibImage } from "lucide-react";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { OptimizedImage } from "@/components/ui/image";
import { MediaPicker } from "@/components/media/MediaPicker";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildPageHeroPrompt } from "@/lib/adminImagePrompts";

const inputCls =
  "w-full rounded-xl border border-secondary bg-background px-4 py-2.5 font-body text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary";
const labelCls = "mb-1.5 block font-body text-xs text-muted-foreground";

export const PAGE_HERO_DEFS = [
  { key: "catalog", label: "کاتالوگ", defaultEyebrow: "کاتالوگ پرده", defaultTitle: "مدل‌ها و نمای نصب" },
  { key: "shop", label: "فروشگاه", defaultEyebrow: "فروشگاه", defaultTitle: "محصولات" },
  { key: "projects", label: "نمونه کارها", defaultEyebrow: "نمونه کارها", defaultTitle: "نمونه‌های اجرا شده" },
  { key: "about", label: "درباره ما", defaultEyebrow: "درباره پرده آنتیک", defaultTitle: "طراحی و اجرای پرده" },
  { key: "contact", label: "تماس", defaultEyebrow: "ارتباط با ما", defaultTitle: "گفت‌وگو را آغاز کنیم" },
];

interface PageHero {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
}

export function emptyPageHero(def: typeof PAGE_HERO_DEFS[0]): PageHero {
  return { eyebrow: def.defaultEyebrow, title: def.defaultTitle, description: "", image: "" };
}

export function buildDefaultPageHeroes(): Record<string, PageHero> {
  return Object.fromEntries(PAGE_HERO_DEFS.map((d) => [d.key, emptyPageHero(d)]));
}

export function normalizePageHeroes(ph: Record<string, unknown>): Record<string, PageHero> {
  const next = buildDefaultPageHeroes();
  if (!ph || typeof ph !== "object") return next;
  for (const d of PAGE_HERO_DEFS) {
    const row = ph[d.key];
    if (row && typeof row === "object") {
      const r = row as Record<string, unknown>;
      next[d.key] = {
        eyebrow: String(r.eyebrow || d.defaultEyebrow),
        title: String(r.title || d.defaultTitle),
        description: String(r.description || ""),
        image: String(r.image || ""),
      };
    }
  }
  return next;
}

export function serializePageHeroes(pageHeroes: Record<string, PageHero>): Record<string, PageHero> {
  return Object.fromEntries(
    PAGE_HERO_DEFS.map((d) => {
      const h = pageHeroes[d.key] || emptyPageHero(d);
      return [
        d.key,
        {
          eyebrow: String(h.eyebrow || "").trim(),
          title: String(h.title || "").trim(),
          description: String(h.description || "").trim(),
          image: String(h.image || "").trim(),
        },
      ];
    })
  );
}

/** UI + upload for page heroes; controlled via value/onChange */
export default function AdminPageHeroes({
  value,
  onChange,
  loading,
}: {
  value: Record<string, { eyebrow: string; title: string; description: string; image: string }>;
  onChange: (v: Record<string, { eyebrow: string; title: string; description: string; image: string }>) => void;
  loading: boolean;
}) {
  const [uploadingPage, setUploadingPage] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");
  const [heroPickerKey, setHeroPickerKey] = useState<string | null>(null);
  // Only one page hero is expanded at a time so the list stays short; every
  // other page renders as a one-line summary (thumbnail + title + status).
  const [expandedKey, setExpandedKey] = useState<string | null>(PAGE_HERO_DEFS[0].key);

  function update(key: string, field: string, v: string) {
    onChange({ ...value, [key]: { ...value[key], [field]: v } });
  }

  async function onImage(key: string, file: File) {
    if (!file) return;
    setUploadingPage(key);
    setLocalError("");
    try {
      const media = await api.media.upload(file);
      const url = media.url;
      if (!url) throw new Error("آپلود پاسخ معتبری نداد");
      update(key, "image", url);
    } catch (e) {
      setLocalError(apiErrorMessage(e));
    } finally {
      setUploadingPage(null);
    }
  }

  return (
    <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
          <ImageIcon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-sm font-black text-foreground">هیرو صفحات داخلی</h2>
          <p className="font-body text-xs text-muted-foreground">
            تصویر و عنوان بالای صفحات کاتالوگ، فروشگاه، نمونه‌کار، درباره ما و تماس
          </p>
        </div>
      </div>
      {localError ? <p className="mt-2 font-body text-xs text-destructive">{localError}</p> : null}
      {!loading && (
        <div className="mt-4 space-y-4">
          {PAGE_HERO_DEFS.map((d) => {
            const h = value[d.key] || emptyPageHero(d);
            const expanded = expandedKey === d.key;
            return (
              <div key={d.key} className="rounded-xl border border-secondary/50 bg-background/50 p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedKey(expanded ? null : d.key)}
                    aria-expanded={expanded}
                    aria-label={`ویرایش بنر صفحهٔ ${d.label}`}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-start"
                  >
                    <span className="relative flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
                      {h.image ? (
                        <OptimizedImage src={h.image} alt="" fill className="object-cover" sizes="80px" />
                      ) : (
                        <Upload className="h-4 w-4 text-muted-foreground" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-body text-xs font-bold text-foreground">
                        {d.label} · {h.title || "بدون عنوان"}
                      </span>
                      <span className="mt-0.5 block truncate font-body text-xs text-muted-foreground">
                        {h.image ? "تصویر دارد" : "تصویر ندارد"}
                        {h.description ? ` · ${h.description}` : ""}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
                      aria-hidden
                    />
                  </button>
                </div>
                {expanded && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>برچسب</label>
                    <input className={inputCls} value={h.eyebrow} onChange={(e) => update(d.key, "eyebrow", e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>عنوان</label>
                    <input className={inputCls} value={h.title} onChange={(e) => update(d.key, "title", e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>توضیح</label>
                    <input
                      className={inputCls}
                      value={h.description}
                      onChange={(e) => update(d.key, "description", e.target.value)}
                      placeholder="متن زیر عنوان"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>تصویر پس‌زمینه</label>
                    <div className="flex min-w-0 flex-wrap items-center gap-3">
                      <div className="relative flex h-16 w-28 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
                        {h.image ? (
                          <OptimizedImage src={h.image} alt="" fill className="object-cover" sizes="112px" />
                        ) : (
                          <Upload className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-3 py-2 font-body text-xs font-bold text-primary">
                          {uploadingPage === d.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {uploadingPage === d.key ? "آپلود…" : h.image ? "تعویض تصویر" : "بارگذاری تصویر"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            disabled={uploadingPage === d.key}
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              e.target.value = "";
                              if (f) onImage(d.key, f);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setHeroPickerKey(d.key)}
                          aria-label={`انتخاب تصویر Hero صفحه ${d.label} از کتابخانه`}
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-secondary/60 bg-secondary/5 px-2 py-2 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
                          disabled={uploadingPage === d.key}
                        >
                          <LibImage className="h-3 w-3" />
                        </button>
                        <AdminAIImageAssistant
                          contextKey={`admin:page-hero:${d.key}`}
                          contextTitle={`تصویر Hero صفحهٔ ${d.label}`}
                          defaultPrompt={buildPageHeroPrompt({ page: d.label, title: h.title, description: h.description })}
                          width={1024}
                          height={768}
                          aspect="landscape"
                          disabled={loading || uploadingPage === d.key}
                          compact
                          onUse={(media) => update(d.key, "image", media.url)}
                        />
                      </div>
                      {h.image ? (
                        <button type="button" onClick={() => update(d.key, "image", "")} className="text-xs text-muted-foreground hover:text-destructive">
                          حذف تصویر
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {heroPickerKey && (
        <MediaPicker
          open={Boolean(heroPickerKey)}
          onOpenChange={(o) => {
            if (!o) setHeroPickerKey(null);
          }}
          mode="single"
          onSelect={(selected) => {
            const media = Array.isArray(selected) ? selected[0] : selected;
            if (media && heroPickerKey) {
              update(heroPickerKey, "image", media.url);
            }
            setHeroPickerKey(null);
          }}
          title="انتخاب تصویر هیرو از کتابخانه"
          aiContext={{
            key: `admin:page-hero:${heroPickerKey}`,
            title: `تصویر Hero صفحهٔ ${PAGE_HERO_DEFS.find((def) => def.key === heroPickerKey)?.label || "سایت"}`,
            defaultPrompt: buildPageHeroPrompt({
              page: PAGE_HERO_DEFS.find((def) => def.key === heroPickerKey)?.label || "سایت",
              title: value[heroPickerKey]?.title || "",
              description: value[heroPickerKey]?.description,
            }),
            aspect: "landscape",
          }}
        />
      )}
    </div>
  );
}
