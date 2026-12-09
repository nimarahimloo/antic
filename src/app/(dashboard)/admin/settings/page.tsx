"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Key, Globe, Sparkles, AlertCircle, Upload, Loader2, Plus, Trash2, Palette, Info, Image as ImageIcon, Image as LibImage } from "lucide-react";
import { api } from "@/api";
import { request } from "@/api/core";
import { compressImage } from "@/lib/compressImage";
import { apiErrorMessage } from "@/lib/apiError";
import { useAuth } from "@/lib/AuthContext";
import { adminToast, adminToasts } from "@/lib/adminToast";
import AdminPageHeroes, {
  buildDefaultPageHeroes,
  normalizePageHeroes,
  serializePageHeroes,
} from "@/components/admin/AdminPageHeroes";
import { OptimizedImage } from "@/components/ui/image";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildLogoPrompt, buildPageHeroPrompt } from "@/lib/adminImagePrompts";
import {
  DEFAULT_TOKENS,
  publishTokensChanged,
  TOKEN_GROUPS,
} from "@/lib/theme-tokens";

const inputCls =
  "w-full rounded-xl border border-secondary bg-background px-4 py-2.5 font-body text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary";
const labelCls = "mb-1.5 block font-body text-xs text-muted-foreground";

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getLocationOrigin() {
  return window.location.origin;
}

function getServerLocationOrigin() {
  return "";
}

interface SiteSetting {
  id: string;
  key: string;
  logo_url?: string;
  logoUrl?: string;
  hero_slides?: Array<{ space?: string; title?: string; subtitle?: string; image?: string }>;
  heroSlides?: Array<{ space?: string; title?: string; subtitle?: string; image?: string }>;
  page_heroes?: Record<string, unknown>;
  pageHeroes?: Record<string, unknown>;
  design_tokens?: Record<string, string>;
  designTokens?: Record<string, string>;
  // SEO fields
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  canonicalUrl?: string;
  robotsPolicy?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  organizationName?: string;
  organizationLogo?: string;
  sitemapEnabled?: boolean;
  verificationGoogle?: string;
  verificationBing?: string;
}

const DEFAULT_SLIDES = [
  { space: "پذیرایی", title: "فضای پذیرایی", subtitle: "پرده‌های شیک برای فضای پذیرایی", image: "/images/migrated/2be489b62_generated_image.png" },
  { space: "آشپزخانه", title: "آشپزخانه", subtitle: "کنترل نور و هماهنگی با دکوراسیون آشپزخانه", image: "/images/migrated/e29f4aed1_generated_image.png" },
  { space: "اتاق خواب", title: "اتاق خواب", subtitle: "حریم خصوصی و آرامش برای اتاق خواب", image: "/images/migrated/58350d5ba_generated_image.png" },
  { space: "فضاهای ویژه", title: "فضاهای ویژه", subtitle: "راهکار اختصاصی برای فضاهای خاص", image: "/images/migrated/7480c6599_generated_image.png" },
];

function emptySlide() {
  return { space: "", title: "", subtitle: "", image: "" };
}

export default function AdminSettingsPage() {
  const appUrl = useSyncExternalStore(
    subscribeToLocation,
    getLocationOrigin,
    getServerLocationOrigin
  );
  const { initializeAuth } = useAuth();
  const [settingId, setSettingId] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [slides, setSlides] = useState(DEFAULT_SLIDES);
  const [pageHeroes, setPageHeroes] = useState(buildDefaultPageHeroes);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSlide, setUploadingSlide] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [logoPickerOpen, setLogoPickerOpen] = useState(false);
  const [slidePickerOpen, setSlidePickerOpen] = useState<{ open: boolean; idx: number } | null>(null);
  // SEO fields
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [seoKeywords, setSeoKeywords] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [robotsPolicy, setRobotsPolicy] = useState("index, follow");
  const [ogTitle, setOgTitle] = useState("");
  const [ogDescription, setOgDescription] = useState("");
  const [ogImage, setOgImage] = useState("");
  const [twitterCard, setTwitterCard] = useState("summary_large_image");
  const [twitterTitle, setTwitterTitle] = useState("");
  const [twitterDescription, setTwitterDescription] = useState("");
  const [twitterImage, setTwitterImage] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationLogo, setOrganizationLogo] = useState("");
  const [sitemapEnabled, setSitemapEnabled] = useState(true);
  const [verificationGoogle, setVerificationGoogle] = useState("");
  const [verificationBing, setVerificationBing] = useState("");
  const [designTokens, setDesignTokens] = useState<Record<string, string>>({});

  // Confirmation for save
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Read the raw response: entities.list normalizes malformed payloads to [],
        // which must not be mistaken for an explicit no-record result.
        const params = new URLSearchParams({ sort_by: "-updated_date", limit: "10" });
        const response = await request<unknown>(`/entities/SiteSetting?${params}`);
        const rows: SiteSetting[] | null = Array.isArray(response)
          ? (response as SiteSetting[])
          : response &&
              typeof response === "object" &&
              "items" in response &&
              Array.isArray((response as { items: unknown[] }).items)
            ? (response as { items: SiteSetting[] }).items
            : null;
        if (!rows) {
          throw new Error("پاسخ فهرست تنظیمات معتبر نیست؛ امکان تشخیص رکورد موجود وجود ندارد.");
        }
        const main =
          rows.find((r) => r.key === "main" || !r.key) ||
          rows[0] ||
          null;
        if (cancelled) return;
        if (main) {
          if (typeof main.id !== "string" || !main.id.trim()) {
            throw new Error("رکورد تنظیمات شناسهٔ معتبر ندارد؛ امکان ذخیرهٔ امن وجود ندارد.");
          }
          setSettingId(String(main.id));
          setLogoUrl(String(main.logo_url || main.logoUrl || ""));
          setSeoTitle(String(main.seoTitle || ""));
          setSeoDescription(String(main.seoDescription || ""));
          setSeoKeywords(String(main.seoKeywords || ""));
          setCanonicalUrl(String(main.canonicalUrl || ""));
          setRobotsPolicy(String(main.robotsPolicy || "index, follow"));
          setOgTitle(String(main.ogTitle || ""));
          setOgDescription(String(main.ogDescription || ""));
          setOgImage(String(main.ogImage || ""));
          setTwitterCard(String(main.twitterCard || "summary_large_image"));
          setTwitterTitle(String(main.twitterTitle || ""));
          setTwitterDescription(String(main.twitterDescription || ""));
          setTwitterImage(String(main.twitterImage || ""));
          setOrganizationName(String(main.organizationName || ""));
          setOrganizationLogo(String(main.organizationLogo || ""));
          setSitemapEnabled(Boolean(main.sitemapEnabled !== false));
          setVerificationGoogle(String(main.verificationGoogle || ""));
          setVerificationBing(String(main.verificationBing || ""));
          setDesignTokens(main.designTokens || main.design_tokens || {});
          const hs = main.hero_slides || main.heroSlides;
          if (Array.isArray(hs) && hs.length) {
            setSlides(
              hs.map((s) => ({
                space: String(s.space || ""),
                title: String(s.title || ""),
                subtitle: String(s.subtitle || ""),
                image: String(s.image || ""),
              }))
            );
          }
          const ph = main.page_heroes || main.pageHeroes;
          if (ph && typeof ph === "object") {
            setPageHeroes(normalizePageHeroes(ph));
          }
        } else {
          setSettingId(null);
        }
      } catch (err) {
        if (!cancelled) {
          const message = apiErrorMessage(err);
          setError(message);
          setLoadError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  async function uploadImage(file: File) {
    const compressed = await compressImage(file);
    const media = await api.media.upload(compressed);
    const url = media.url;
    if (!url) throw new Error("آپلود پاسخ معتبری نداد");
    return url;
  }

  async function onLogoFile(file: File) {
    if (!file) return;
    setUploadingLogo(true);
    setError("");
    try {
      const url = await uploadImage(file);
      setLogoUrl(url);
      setHint("لوگو آپلود شد؛ برای اعمال ذخیره کنید.");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setUploadingLogo(false);
    }
  }

  async function onSlideImage(idx: number, file: File) {
    if (!file) return;
    setUploadingSlide(idx);
    setError("");
    try {
      const url = await uploadImage(file);
      setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, image: url } : s)));
      setHint("تصویر اسلاید آپلود شد؛ برای اعمال ذخیره کنید.");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setUploadingSlide(null);
    }
  }

  function updateSlide(idx: number, key: string, value: string) {
    setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, [key]: value } : s)));
  }

  function updateToken(key: string, value: string) {
    setDesignTokens((prev) => ({ ...prev, [key]: value }));
  }

  function addSlide() {
    setSlides((prev) => [...prev, emptySlide()]);
  }

  function removeSlide(idx: number) {
    setSlides((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  async function save() {
    const confirmed = await confirm({
      title: "ذخیره تنظیمات ظاهری",
      description: "آیا می‌خواهید تغییرات لوگو، بنر هیرو و تنظیمات ظاهری ذخیره شود؟",
      confirmLabel: "ذخیره",
      cancelLabel: "انصراف",
      variant: "primary",
    });
    if (!confirmed) return;

    setSaving(true);
    setError("");
    setHint("");
    const payload = {
      key: "main",
      logo_url: logoUrl || null,
      hero_slides: slides
        .filter((s) => s.image || s.title)
        .map((s) => ({
          space: (s.space || s.title || "").trim(),
          title: (s.title || s.space || "").trim(),
          subtitle: (s.subtitle || "").trim(),
          image: (s.image || "").trim(),
        })),
      page_heroes: serializePageHeroes(pageHeroes),
      // SEO fields
      seoTitle: seoTitle || undefined,
      seoDescription: seoDescription || undefined,
      seoKeywords: seoKeywords || undefined,
      canonicalUrl: canonicalUrl || undefined,
      robotsPolicy: robotsPolicy || undefined,
      ogTitle: ogTitle || undefined,
      ogDescription: ogDescription || undefined,
      ogImage: ogImage || undefined,
      twitterCard: twitterCard || undefined,
      twitterTitle: twitterTitle || undefined,
      twitterDescription: twitterDescription || undefined,
      twitterImage: twitterImage || undefined,
      organizationName: organizationName || undefined,
      organizationLogo: organizationLogo || undefined,
      sitemapEnabled: sitemapEnabled,
      design_tokens: designTokens,
      verificationGoogle: verificationGoogle || undefined,
      verificationBing: verificationBing || undefined,
    }
    try {
      if (settingId) {
        await api.entities.SiteSetting.update(settingId, payload);
      } else {
        const created = (await api.entities.SiteSetting.create(payload)) as { id?: string } | null;
        if (created?.id) setSettingId(String(created.id));
      }
      setHint("ذخیره شد. تغییرات در سایت اعمال می‌شود.");
      adminToasts.settingsSaved("تنظیمات ظاهری");
      publishTokensChanged(designTokens);
      if (typeof initializeAuth === "function") {
        await initializeAuth();
      }
    } catch (e) {
      setError(apiErrorMessage(e));
      adminToast("error", "تنظیمات", apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-xl font-black text-foreground">تنظیمات</h1>
      <p className="mt-1 font-body text-xs text-muted-foreground">لوگو، بنر هیرو و وضعیت استقرار</p>

      <div className="mt-6 space-y-6">
        <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
              <ImageIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-black text-foreground">لوگوی سایت</h2>
              <p className="font-body text-xs text-muted-foreground">نمایش در هدر و فوتر</p>
            </div>
          </div>
          {loading ? (
            <div className="mt-4 flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-secondary/60 bg-background">
                {logoUrl ? (
                  <OptimizedImage src={logoUrl} alt="لوگو" fill className="object-contain" sizes="80px" />
                ) : (
                  <OptimizedImage src="/brand/mark.svg" alt="پیش‌فرض" fill sizes="80px" className="h-12 w-12 object-contain opacity-70" priority />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-4 py-2.5 font-body text-xs font-bold text-primary">
                  {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploadingLogo ? "آپلود…" : logoUrl ? "تعویض لوگو" : "آپلود لوگو"}
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" className="hidden" disabled={uploadingLogo} onChange={(e) => { const f = e.target.files?.[0] || null; e.target.value = ""; if (f) onLogoFile(f); }} />
                </label>
                <button
                  type="button"
                  onClick={() => setLogoPickerOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-secondary/60 bg-secondary/5 px-3 py-2.5 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
                  disabled={uploadingLogo}
                >
                  <LibImage className="h-3.5 w-3.5" /> کتابخانه
                </button>
                <AdminAIImageAssistant
                  contextKey="admin:settings:logo"
                  contextTitle="لوگوی سایت آنتیک"
                  defaultPrompt={buildLogoPrompt()}
                  width={1024}
                  height={1024}
                  aspect="square"
                  disabled={loading || saving || uploadingLogo}
                  compact
                  onUse={(media) => {
                    setLogoUrl(media.url);
                    setHint("لوگوی تولیدشده انتخاب شد؛ برای اعمال ذخیره کنید.");
                  }}
                />
                {logoUrl && (
                  <button type="button" onClick={() => setLogoUrl("")} className="rounded-xl border border-secondary/70 px-3 py-2.5 text-xs text-muted-foreground hover:border-destructive hover:text-destructive">بازگشت به پیش‌فرض</button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
                <ImageIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-sm font-black text-foreground">بنر هیرو (صفحه اصلی)</h2>
                <p className="font-body text-xs text-muted-foreground">تصویر، عنوان و توضیح هر اسلاید</p>
              </div>
            </div>
            <button type="button" onClick={addSlide} className="btn-ghost-gold min-h-11 text-xs">
              <Plus className="h-3.5 w-3.5" /> افزودن اسلاید
            </button>
          </div>
          {!loading && (
            <div className="mt-4 space-y-4">
              {slides.map((s, idx) => (
                <div key={idx} className="rounded-xl border border-secondary/50 bg-background/50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-body text-xs font-bold text-muted-foreground">اسلاید {idx + 1}</span>
                    <button type="button" onClick={() => removeSlide(idx)} disabled={slides.length <= 1} className="flex h-8 w-8 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive disabled:opacity-40" aria-label="حذف اسلاید">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>عنوان</label>
                      <input className={inputCls} value={s.title} onChange={(e) => updateSlide(idx, "title", e.target.value)} placeholder="مثلاً فضای پذیرایی" />
                    </div>
                    <div>
                      <label className={labelCls}>برچسب کوتاه</label>
                      <input className={inputCls} value={s.space} onChange={(e) => updateSlide(idx, "space", e.target.value)} placeholder="مثلاً پذیرایی" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>توضیح</label>
                      <input className={inputCls} value={s.subtitle} onChange={(e) => updateSlide(idx, "subtitle", e.target.value)} placeholder="متن زیر عنوان" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>تصویر</label>
                      <div className="flex min-w-0 flex-wrap items-center gap-3">
                        <div className="relative flex h-16 w-24 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
                          {s.image ? <OptimizedImage src={s.image} alt="" fill className="object-cover" sizes="96px" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-3 py-2 font-body text-xs font-bold text-primary">
                          {uploadingSlide === idx ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {uploadingSlide === idx ? "آپلود…" : s.image ? "تعویض" : "انتخاب"}
                          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" disabled={uploadingSlide === idx} onChange={(e) => { const f = e.target.files?.[0] || null; e.target.value = ""; if (f) onSlideImage(idx, f); }} />
                        </label>
                        <button
                          type="button"
                          onClick={() => setSlidePickerOpen({ open: true, idx })}
                          aria-label={`انتخاب تصویر اسلاید ${idx + 1} از کتابخانه`}
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-secondary/60 bg-secondary/5 px-2 py-2 font-body text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary"
                          disabled={uploadingSlide === idx}
                        >
                          <LibImage className="h-3 w-3" />
                        </button>
                        <AdminAIImageAssistant
                          contextKey={`admin:settings:slide:${idx}`}
                          contextTitle={`تصویر اسلاید ${idx + 1} · ${s.title || s.space || "صفحهٔ اصلی"}`}
                          defaultPrompt={buildPageHeroPrompt({ page: "صفحهٔ اصلی", title: s.title || s.space, description: s.subtitle, kind: "home-slide" })}
                          width={1024}
                          height={768}
                          aspect="landscape"
                          disabled={loading || saving || uploadingSlide === idx}
                          compact
                          onUse={(media) => {
                            updateSlide(idx, "image", media.url);
                            setHint("تصویر اسلاید انتخاب شد؛ برای اعمال ذخیره کنید.");
                          }}
                        />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <AdminPageHeroes value={pageHeroes} onChange={setPageHeroes} loading={loading} />

        <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
              <Palette className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-black text-foreground">طراحی و رنگ‌ها (تنظیمات پویا)</h2>
              <p className="font-body text-xs text-muted-foreground">
                رنگ‌های سایت را بدون авиа editing کد تغییر دهید؛ مقادیر به قالب HSL (مثلاً
                <code className="font-mono text-[10px]">221 83% 53%</code>) وارد شوند و بلافاصله اعمال می‌شوند.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {TOKEN_GROUPS.map((group) => (
              <div key={group.label}>
                <h3 className="font-body text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {group.label}
                </h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                  {group.tokens.map((t) => {
                    const value = designTokens[t.key] || DEFAULT_TOKENS[t.key] || "";
                    return (
                      <div key={t.key} className="flex flex-col items-center gap-1">
                        <label className="font-body text-[10px] text-muted-foreground leading-none text-center">
                          {t.label}
                        </label>
                        <div className="relative w-full h-8">
                          <input
                            type="text"
                            value={value}
                            onChange={(e) => updateToken(t.key, e.target.value)}
                            className="w-full h-8 rounded-xl border border-secondary/60 bg-background px-2 py-1.5 font-mono text-[10px] text-foreground outline-none transition-colors focus:border-primary text-center"
                            placeholder={String(DEFAULT_TOKENS[t.key] || "")}
                            title={t.label}
                          />
                          <div
                            className="absolute inset-0 rounded-xl border border-white/60 shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
                            style={{ background: `hsl(${value})`, opacity: value ? 1 : 0.15 }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="mt-3 flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDesignTokens({})}
                className="rounded-lg border border-secondary/70 px-3 py-1.5 font-body text-xs text-muted-foreground hover:border-primary/60 disabled:opacity-50"
                disabled={Object.keys(designTokens).length === 0}
              >
                بازنشانی به پیش‌فرض
              </button>
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/50 text-primary">
                <Info className="h-3 w-3" />
              </span>
              <span className="font-body text-xs text-muted-foreground">
                تغییرات با دکمهٔ «ذخیره تنظیمات ظاهری» اعمال می‌شوند.
              </span>
            </div>
          </div>
        </div>

        {(loadError || error) && (
          <div className="space-y-2" role="alert">
            <p className="font-body text-xs text-destructive">{loadError || error}</p>
            {loadError && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setLoadError("");
                  setError("");
                  setLoadAttempt((attempt) => attempt + 1);
                }}
                disabled={loading}
                className="rounded-lg border border-secondary/70 px-3 py-2 font-body text-xs text-foreground hover:border-primary/60 disabled:opacity-50"
              >
                تلاش دوباره برای بارگذاری
              </button>
            )}
          </div>
        )}
        {hint && <p className="font-body text-xs text-primary">{hint}</p>}

        <button type="button" onClick={save} disabled={saving || loading || Boolean(loadError)} className="btn-gold">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? "در حال ذخیره…" : "ذخیره تنظیمات ظاهری"}
        </button>

        <div className="rounded-2xl border border-secondary/60 bg-card p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
              <Key className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-black text-foreground">API</h2>
              <p className="font-body text-xs text-muted-foreground">بک‌اند خود پروژه</p>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-secondary/60 bg-background p-3">
            <p className="font-body text-[11px] text-muted-foreground">آدرس پایه</p>
            <code className="mt-1 block overflow-x-auto font-mono text-xs text-primary" dir="ltr">{appUrl}/api</code>
          </div>
        </div>

        <div className="rounded-2xl border border-secondary/60 bg-card p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-black text-foreground">آمادگی انتشار</h2>
            </div>
          </div>
          <ul className="mt-4 space-y-2.5">
            <Item label="بدون وابستگی Base44 / Wix" />
            <Item label="فروشگاه و سبد محلی" />
            <Item label="پنل ادمین محصولات و سفارش‌ها" />
            <Item label="مدیریت لوگو و بنر هیرو" />
          </ul>
        </div>
      </div>

    {dialogState.open && dialogState.options && (
      <ConfirmationDialog
        open={dialogState.open}
        onOpenChange={handleCancel}
        title={dialogState.options.title}
        description={dialogState.options.description}
        confirmLabel={dialogState.options.confirmLabel}
        cancelLabel={dialogState.options.cancelLabel}
        variant={dialogState.options.variant}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    )}

    <MediaPicker
      open={logoPickerOpen}
      onOpenChange={setLogoPickerOpen}
      mode="single"
      onSelect={(selected) => {
        const media = Array.isArray(selected) ? selected[0] : selected;
        if (media) setLogoUrl(media.url);
      }}
      title="انتخاب لوگو از کتابخانه"
      aiContext={{ key: "admin:settings:logo", title: "لوگوی سایت آنتیک", defaultPrompt: buildLogoPrompt(), aspect: "square" }}
    />

    {slidePickerOpen && (
      <MediaPicker
        open={slidePickerOpen.open}
        onOpenChange={(o) => setSlidePickerOpen(o ? { open: true, idx: slidePickerOpen.idx } : null)}
        mode="single"
        onSelect={(selected) => {
          const media = Array.isArray(selected) ? selected[0] : selected;
          if (media && slidePickerOpen) {
            setSlides((prev) =>
              prev.map((s, i) => (i === slidePickerOpen.idx ? { ...s, image: media.url } : s))
            );
          }
          setSlidePickerOpen(null);
        }}
        title="انتخاب تصویر اسلاید از کتابخانه"
        aiContext={{
          key: `admin:settings:slide:${slidePickerOpen.idx}`,
          title: `تصویر اسلاید ${slidePickerOpen.idx + 1}`,
          defaultPrompt: buildPageHeroPrompt({ page: "صفحهٔ اصلی", title: slides[slidePickerOpen.idx]?.title || slides[slidePickerOpen.idx]?.space || "صفحهٔ اصلی", description: slides[slidePickerOpen.idx]?.subtitle, kind: "home-slide" }),
          aspect: "landscape",
        }}
      />
    )}
  </div>
  );
}

function Item({ warn, label }: { warn?: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border ${warn ? "border-accent/50 text-accent" : "border-primary/50 text-primary"}`}>
        {warn ? <AlertCircle className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
      </span>
      <span className="font-body text-xs text-foreground/90">{label}</span>
    </li>
  );
}
