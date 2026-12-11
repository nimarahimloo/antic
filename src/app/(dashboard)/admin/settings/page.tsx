"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronDown, Globe, Images, LayoutTemplate, Upload, Loader2, Plus, Trash2, Palette, Info, Image as ImageIcon, Image as LibImage, type LucideIcon } from "lucide-react";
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
  "w-full rounded-xl border border-secondary bg-background px-4 py-2.5 font-body text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary";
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

// Settings are split into tabs so an admin never has to scroll through every
// section to reach the one they need; the save bar stays visible at all times.
type SettingsTab = "brand" | "home-hero" | "page-heroes" | "design" | "seo";

const SETTINGS_TABS: Array<{ key: SettingsTab; label: string; hint: string; icon: LucideIcon }> = [
  { key: "brand", label: "لوگو", hint: "لوگوی بالای سایت و فوتر را اینجا عوض کنید.", icon: ImageIcon },
  { key: "home-hero", label: "بنر صفحهٔ اصلی", hint: "تصویرها و متن‌های اسلاید بزرگ صفحهٔ اول.", icon: Images },
  { key: "page-heroes", label: "بنر صفحات داخلی", hint: "عنوان و تصویر بالای کاتالوگ، فروشگاه و بقیهٔ صفحه‌ها.", icon: LayoutTemplate },
  { key: "design", label: "رنگ و طراحی", hint: "رنگ‌های سایت را با انتخاب از چرخهٔ رنگ عوض کنید؛ نیازی به کد نیست.", icon: Palette },
  { key: "seo", label: "سئو و اشتراک‌گذاری", hint: "عنوان و توضیحی که در گوگل و شبکه‌های اجتماعی دیده می‌شود.", icon: Globe },
];

/** Convert a stored HSL triple ("221 83% 53%") to a #rrggbb value for color inputs. */
function hslToHex(value: string): string {
  const match = value.trim().match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  if (!match) return "#000000";
  const h = (((Number(match[1]) % 360) + 360) % 360) / 360;
  const s = Math.min(100, Math.max(0, Number(match[2]))) / 100;
  const l = Math.min(100, Math.max(0, Number(match[3]))) / 100;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    let turn = t;
    if (turn < 0) turn += 1;
    if (turn > 1) turn -= 1;
    if (turn < 1 / 6) return p + (q - p) * 6 * turn;
    if (turn < 1 / 2) return q;
    if (turn < 2 / 3) return p + (q - p) * (2 / 3 - turn) * 6;
    return p;
  };
  const toHex = (t: number) =>
    Math.round(channel(t) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(h + 1 / 3)}${toHex(h)}${toHex(h - 1 / 3)}`;
}

/** Convert a #rrggbb color-input value back to the stored HSL triple format. */
function hexToHsl(hex: string): string {
  const match = hex.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!match) return "0 0% 0%";
  const n = parseInt(match[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return `0 0% ${Math.round(l * 100)}%`;
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

interface HeroSlideValue {
  space: string;
  title: string;
  subtitle: string;
  image: string;
}

type PageHeroValue = { eyebrow: string; title: string; description: string; image: string };

interface SettingsSnapshotValues {
  logoUrl: string;
  slides: HeroSlideValue[];
  pageHeroes: Record<string, PageHeroValue>;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonicalUrl: string;
  robotsPolicy: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterCard: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  organizationName: string;
  organizationLogo: string;
  sitemapEnabled: boolean;
  verificationGoogle: string;
  verificationBing: string;
  designTokens: Record<string, string>;
}

/**
 * Serialize the editable settings into a stable string. The loaded (or last
 * successfully saved) serialization is kept as `savedSnapshot`; any mismatch
 * means the admin has unsaved changes. Keeping one builder for both sides
 * guarantees the comparison never drifts.
 */
function buildSettingsSnapshot(values: SettingsSnapshotValues): string {
  return JSON.stringify({
    logoUrl: values.logoUrl,
    slides: values.slides,
    pageHeroes: values.pageHeroes,
    seoTitle: values.seoTitle,
    seoDescription: values.seoDescription,
    seoKeywords: values.seoKeywords,
    canonicalUrl: values.canonicalUrl,
    robotsPolicy: values.robotsPolicy,
    ogTitle: values.ogTitle,
    ogDescription: values.ogDescription,
    ogImage: values.ogImage,
    twitterCard: values.twitterCard,
    twitterTitle: values.twitterTitle,
    twitterDescription: values.twitterDescription,
    twitterImage: values.twitterImage,
    organizationName: values.organizationName,
    organizationLogo: values.organizationLogo,
    sitemapEnabled: values.sitemapEnabled,
    verificationGoogle: values.verificationGoogle,
    verificationBing: values.verificationBing,
    designTokens: values.designTokens,
  });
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
  const [activeTab, setActiveTab] = useState<SettingsTab>("brand");
  const [expandedSlide, setExpandedSlide] = useState(0);
  // Baseline snapshot captured after load (and after each save) so the sticky
  // save bar can warn about unsaved changes without tracking every setter.
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);

  const snapshot = buildSettingsSnapshot({
    logoUrl,
    slides,
    pageHeroes,
    seoTitle,
    seoDescription,
    seoKeywords,
    canonicalUrl,
    robotsPolicy,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard,
    twitterTitle,
    twitterDescription,
    twitterImage,
    organizationName,
    organizationLogo,
    sitemapEnabled,
    verificationGoogle,
    verificationBing,
    designTokens,
  });

  const isDirty = savedSnapshot !== null && snapshot !== savedSnapshot;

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
          const loadedLogoUrl = String(main.logo_url || main.logoUrl || "");
          const loadedSeoTitle = String(main.seoTitle || "");
          const loadedSeoDescription = String(main.seoDescription || "");
          const loadedSeoKeywords = String(main.seoKeywords || "");
          const loadedCanonicalUrl = String(main.canonicalUrl || "");
          const loadedRobotsPolicy = String(main.robotsPolicy || "index, follow");
          const loadedOgTitle = String(main.ogTitle || "");
          const loadedOgDescription = String(main.ogDescription || "");
          const loadedOgImage = String(main.ogImage || "");
          const loadedTwitterCard = String(main.twitterCard || "summary_large_image");
          const loadedTwitterTitle = String(main.twitterTitle || "");
          const loadedTwitterDescription = String(main.twitterDescription || "");
          const loadedTwitterImage = String(main.twitterImage || "");
          const loadedOrganizationName = String(main.organizationName || "");
          const loadedOrganizationLogo = String(main.organizationLogo || "");
          const loadedSitemapEnabled = Boolean(main.sitemapEnabled !== false);
          const loadedVerificationGoogle = String(main.verificationGoogle || "");
          const loadedVerificationBing = String(main.verificationBing || "");
          const loadedDesignTokens = main.designTokens || main.design_tokens || {};
          const rawSlides = main.hero_slides || main.heroSlides;
          const loadedSlides: HeroSlideValue[] =
            Array.isArray(rawSlides) && rawSlides.length
              ? rawSlides.map((s) => ({
                  space: String(s.space || ""),
                  title: String(s.title || ""),
                  subtitle: String(s.subtitle || ""),
                  image: String(s.image || ""),
                }))
              : DEFAULT_SLIDES;
          const rawPageHeroes = main.page_heroes || main.pageHeroes;
          const loadedPageHeroes =
            rawPageHeroes && typeof rawPageHeroes === "object"
              ? normalizePageHeroes(rawPageHeroes)
              : buildDefaultPageHeroes();

          setSettingId(String(main.id));
          setLogoUrl(loadedLogoUrl);
          setSeoTitle(loadedSeoTitle);
          setSeoDescription(loadedSeoDescription);
          setSeoKeywords(loadedSeoKeywords);
          setCanonicalUrl(loadedCanonicalUrl);
          setRobotsPolicy(loadedRobotsPolicy);
          setOgTitle(loadedOgTitle);
          setOgDescription(loadedOgDescription);
          setOgImage(loadedOgImage);
          setTwitterCard(loadedTwitterCard);
          setTwitterTitle(loadedTwitterTitle);
          setTwitterDescription(loadedTwitterDescription);
          setTwitterImage(loadedTwitterImage);
          setOrganizationName(loadedOrganizationName);
          setOrganizationLogo(loadedOrganizationLogo);
          setSitemapEnabled(loadedSitemapEnabled);
          setVerificationGoogle(loadedVerificationGoogle);
          setVerificationBing(loadedVerificationBing);
          setDesignTokens(loadedDesignTokens);
          setSlides(loadedSlides);
          setPageHeroes(loadedPageHeroes);
          // The loaded values become the "saved" baseline for dirty detection.
          setSavedSnapshot(
            buildSettingsSnapshot({
              logoUrl: loadedLogoUrl,
              slides: loadedSlides,
              pageHeroes: loadedPageHeroes,
              seoTitle: loadedSeoTitle,
              seoDescription: loadedSeoDescription,
              seoKeywords: loadedSeoKeywords,
              canonicalUrl: loadedCanonicalUrl,
              robotsPolicy: loadedRobotsPolicy,
              ogTitle: loadedOgTitle,
              ogDescription: loadedOgDescription,
              ogImage: loadedOgImage,
              twitterCard: loadedTwitterCard,
              twitterTitle: loadedTwitterTitle,
              twitterDescription: loadedTwitterDescription,
              twitterImage: loadedTwitterImage,
              organizationName: loadedOrganizationName,
              organizationLogo: loadedOrganizationLogo,
              sitemapEnabled: loadedSitemapEnabled,
              verificationGoogle: loadedVerificationGoogle,
              verificationBing: loadedVerificationBing,
              designTokens: loadedDesignTokens,
            })
          );
        } else {
          setSettingId(null);
          setSavedSnapshot(
            buildSettingsSnapshot({
              logoUrl: "",
              slides: DEFAULT_SLIDES,
              pageHeroes: buildDefaultPageHeroes(),
              seoTitle: "",
              seoDescription: "",
              seoKeywords: "",
              canonicalUrl: "",
              robotsPolicy: "index, follow",
              ogTitle: "",
              ogDescription: "",
              ogImage: "",
              twitterCard: "summary_large_image",
              twitterTitle: "",
              twitterDescription: "",
              twitterImage: "",
              organizationName: "",
              organizationLogo: "",
              sitemapEnabled: true,
              verificationGoogle: "",
              verificationBing: "",
              designTokens: {},
            })
          );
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
    setExpandedSlide(slides.length);
  }

  function removeSlide(idx: number) {
    setSlides((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
    setExpandedSlide((prev) => {
      if (prev === idx) return 0;
      return prev > idx ? prev - 1 : prev;
    });
  }

  async function save() {
    const confirmed = await confirm({
      title: "ذخیره تنظیمات سایت",
      description: "تغییرات این صفحه (لوگو، بنرها، رنگ‌ها و سئو) در سایت اعمال می‌شود. ادامه می‌دهید؟",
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
      setSavedSnapshot(snapshot);
      adminToasts.settingsSaved("تنظیمات سایت");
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
    <div className="pb-4">
      <h1 className="font-display text-xl font-black text-foreground">تنظیمات سایت</h1>
      <p className="mt-1 font-body text-xs leading-6 text-muted-foreground">
        هر بخش جدا انتخاب می‌شود؛ فقط همان بخش نمایش داده می‌شود و لازم نیست برای رسیدن به یک
        قسمت، کل صفحه را اسکرول کنید. دکمهٔ ذخیره همیشه پایین صفحه در دسترس است.
      </p>

      {/* Section tabs: one section on screen at a time instead of one long page. */}
      <div className="sticky top-16 z-20 -mx-1 bg-background/95 px-1 py-3 backdrop-blur">
        <div role="tablist" aria-label="بخش‌های تنظیمات" className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 font-body text-xs font-bold transition-colors ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-secondary/60 bg-card text-muted-foreground hover:border-primary/60 hover:text-primary"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {tab.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 font-body text-xs text-muted-foreground">
          {SETTINGS_TABS.find((tab) => tab.key === activeTab)?.hint}
        </p>
      </div>

      {loading ? (
        <div className="flex flex-col items-center gap-3 py-16" role="status" aria-busy="true">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <p className="font-body text-sm text-muted-foreground">در حال بارگذاری تنظیمات…</p>
        </div>
      ) : activeTab === "brand" ? (
        <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
              <ImageIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-black text-foreground">لوگوی سایت</h2>
              <p className="font-body text-xs text-muted-foreground">نمایش در هدر و فوتر همهٔ صفحه‌ها</p>
            </div>
          </div>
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
          <p className="mt-4 font-body text-xs leading-6 text-muted-foreground">
            نکته: بعد از انتخاب تصویر، تا روی «ذخیره» پایین صفحه نزنید، تغییر در سایت نمایش داده نمی‌شود.
          </p>
        </div>
      ) : activeTab === "home-hero" ? (
        <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
                <ImageIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-sm font-black text-foreground">بنر صفحهٔ اصلی</h2>
                <p className="font-body text-xs text-muted-foreground">تصویر، عنوان و توضیح هر اسلاید؛ روی هر اسلاید بزنید تا باز شود</p>
              </div>
            </div>
            <button type="button" onClick={addSlide} className="btn-ghost-gold min-h-11 text-xs">
              <Plus className="h-3.5 w-3.5" /> افزودن اسلاید
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {slides.map((s, idx) => {
              const expanded = expandedSlide === idx;
              return (
                <div key={idx} className="rounded-xl border border-secondary/50 bg-background/50 p-3 sm:p-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedSlide(expanded ? -1 : idx)}
                      aria-expanded={expanded}
                      aria-label={`ویرایش اسلاید ${idx + 1}`}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-start"
                    >
                      <span className="relative flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
                        {s.image ? <OptimizedImage src={s.image} alt="" fill className="object-cover" sizes="80px" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-body text-xs font-bold text-foreground">
                          اسلاید {String(idx + 1).padStart(2, "0")} · {s.title || s.space || "بدون عنوان"}
                        </span>
                        <span className="mt-0.5 block truncate font-body text-xs text-muted-foreground">{s.subtitle || "بدون توضیح"}</span>
                      </span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
                    </button>
                    <button type="button" onClick={() => removeSlide(idx)} disabled={slides.length <= 1} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive disabled:opacity-40" aria-label={`حذف اسلاید ${idx + 1}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {expanded && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
                            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-secondary/60 bg-secondary/5 px-2 py-2 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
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
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : activeTab === "page-heroes" ? (
        <AdminPageHeroes value={pageHeroes} onChange={setPageHeroes} loading={loading} />
      ) : activeTab === "design" ? (
        <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary">
              <Palette className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm font-black text-foreground">رنگ و طراحی سایت</h2>
              <p className="font-body text-xs leading-6 text-muted-foreground">
                روی رنگ هر قسمت بزنید و رنگ جدید را انتخاب کنید؛ مقدار به‌صورت خودکار تنظیم می‌شود و نیازی به دانستن کد رنگ نیست.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-5">
            {TOKEN_GROUPS.map((group) => (
              <div key={group.label}>
                <h3 className="mb-2 font-body text-xs font-bold text-foreground">{group.label}</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.tokens.map((t) => {
                    const value = designTokens[t.key] || DEFAULT_TOKENS[t.key] || "";
                    const fieldId = `token-${t.key}`;
                    return (
                      <div key={t.key} className="rounded-xl border border-secondary/50 bg-background/50 p-3">
                        <label htmlFor={fieldId} className="mb-2 block font-body text-xs font-bold text-muted-foreground">
                          {t.label}
                        </label>
                        {t.key === "--radius" ? (
                          <input
                            id={fieldId}
                            type="text"
                            dir="ltr"
                            value={value}
                            onChange={(e) => updateToken(t.key, e.target.value)}
                            className="h-10 w-full rounded-lg border border-secondary/60 bg-background px-2 font-mono text-xs text-foreground outline-none transition-colors focus:border-primary"
                            placeholder={String(DEFAULT_TOKENS[t.key] || "")}
                            title={t.label}
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              aria-label={`انتخاب رنگ ${t.label}`}
                              value={hslToHex(value)}
                              onChange={(e) => updateToken(t.key, hexToHsl(e.target.value))}
                              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-secondary/60 bg-background p-1"
                            />
                            <input
                              id={fieldId}
                              type="text"
                              dir="ltr"
                              value={value}
                              onChange={(e) => updateToken(t.key, e.target.value)}
                              className="h-10 min-w-0 flex-1 rounded-lg border border-secondary/60 bg-background px-2 font-mono text-xs text-foreground outline-none transition-colors focus:border-primary"
                              placeholder={String(DEFAULT_TOKENS[t.key] || "")}
                              title="کد رنگ — معمولاً نیازی به تغییر دستی ندارد"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setDesignTokens({})}
                className="rounded-lg border border-secondary/70 px-3 py-2 font-body text-xs text-muted-foreground hover:border-primary/60 disabled:opacity-50"
                disabled={Object.keys(designTokens).length === 0}
              >
                بازگشت همهٔ رنگ‌ها به پیش‌فرض
              </button>
              <span className="inline-flex items-center gap-2 font-body text-xs text-muted-foreground">
                <Info className="h-4 w-4 text-primary" aria-hidden />
                تغییرات رنگ با دکمهٔ «ذخیره» پایین صفحه در سایت اعمال می‌شوند.
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
            <h2 className="font-display text-sm font-black text-foreground">عنوان و توضیح در گوگل</h2>
            <p className="mt-1 font-body text-xs leading-6 text-muted-foreground">
              این متن‌ها همان چیزی است که وقتی کسی سایت را در گوگل جستجو می‌کند می‌بیند؛ خالی بگذارید تا متن پیش‌فرض استفاده شود.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="seo-title">عنوان سایت در گوگل</label>
                <input id="seo-title" className={inputCls} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="مثلاً پرده آنتیک | طراحی و اجرای پرده" />
              </div>
              <div>
                <label className={labelCls} htmlFor="seo-keywords">کلمات کلیدی (با ویرگول جدا کنید)</label>
                <input id="seo-keywords" className={inputCls} value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} placeholder="پرده، زبرا، رومن، شید" />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls} htmlFor="seo-description">توضیح کوتاه سایت</label>
                <textarea id="seo-description" rows={3} className={inputCls} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} placeholder="یک یا دو جمله دربارهٔ کاری که انجام می‌دهید" />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls} htmlFor="seo-canonical">آدرس اصلی سایت (معمولاً خالی بماند)</label>
                <input id="seo-canonical" dir="ltr" className={inputCls} value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} placeholder="https://pardehantic.ir/" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
            <h2 className="font-display text-sm font-black text-foreground">نمایش هنگام اشتراک‌گذاری لینک سایت</h2>
            <p className="mt-1 font-body text-xs leading-6 text-muted-foreground">
              وقتی لینک سایت در واتساپ، تلگرام یا شبکه‌های اجتماعی فرستاده می‌شود، این عنوان، توضیح و تصویر دیده می‌شود.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="og-title">عنوان هنگام اشتراک‌گذاری</label>
                <input id="og-title" className={inputCls} value={ogTitle} onChange={(e) => setOgTitle(e.target.value)} placeholder="همان عنوان گوگل، مگر اینکه متن دیگری بخواهید" />
              </div>
              <div>
                <label className={labelCls} htmlFor="og-image">آدرس تصویر اشتراک‌گذاری</label>
                <input id="og-image" dir="ltr" className={inputCls} value={ogImage} onChange={(e) => setOgImage(e.target.value)} placeholder="/og-image.jpg" />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls} htmlFor="og-description">توضیح هنگام اشتراک‌گذاری</label>
                <textarea id="og-description" rows={3} className={inputCls} value={ogDescription} onChange={(e) => setOgDescription(e.target.value)} placeholder="متن کوتاهی که زیر عنوان لینک نمایش داده می‌شود" />
              </div>
              <div>
                <label className={labelCls} htmlFor="twitter-card">نوع نمایش در ایکس (توییتر)</label>
                <select id="twitter-card" className={inputCls} value={twitterCard} onChange={(e) => setTwitterCard(e.target.value)}>
                  <option value="summary_large_image">کارت بزرگ با تصویر</option>
                  <option value="summary">کارت کوچک</option>
                  <option value="player">پخش‌کننده</option>
                  <option value="app">نمایش برنامه</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="twitter-title">عنوان در ایکس</label>
                <input id="twitter-title" className={inputCls} value={twitterTitle} onChange={(e) => setTwitterTitle(e.target.value)} placeholder="خالی = همان عنوان اشتراک‌گذاری" />
              </div>
              <div>
                <label className={labelCls} htmlFor="twitter-image">آدرس تصویر در ایکس</label>
                <input id="twitter-image" dir="ltr" className={inputCls} value={twitterImage} onChange={(e) => setTwitterImage(e.target.value)} placeholder="خالی = همان تصویر اشتراک‌گذاری" />
              </div>
              <div>
                <label className={labelCls} htmlFor="twitter-description">توضیح در ایکس</label>
                <input id="twitter-description" className={inputCls} value={twitterDescription} onChange={(e) => setTwitterDescription(e.target.value)} placeholder="خالی = همان توضیح اشتراک‌گذاری" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-secondary/60 bg-card p-4 sm:p-5">
            <h2 className="font-display text-sm font-black text-foreground">نام مجموعه و تأیید موتورهای جستجو</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="org-name">نام مجموعه</label>
                <input id="org-name" className={inputCls} value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="مثلاً پرده آنتیک" />
              </div>
              <div>
                <label className={labelCls} htmlFor="org-logo">آدرس لوگوی مجموعه</label>
                <input id="org-logo" dir="ltr" className={inputCls} value={organizationLogo} onChange={(e) => setOrganizationLogo(e.target.value)} placeholder="/brand/mark.svg" />
              </div>
              <div>
                <label className={labelCls} htmlFor="robots-policy">نمایش در نتایج جستجو</label>
                <select id="robots-policy" className={inputCls} value={robotsPolicy} onChange={(e) => setRobotsPolicy(e.target.value)}>
                  <option value="index, follow">نمایش داده شود (پیشنهاد)</option>
                  <option value="noindex, follow">نمایش داده نشود، ولی لینک‌ها دنبال شوند</option>
                  <option value="index, nofollow">نمایش داده شود، ولی لینک‌ها دنبال نشوند</option>
                  <option value="noindex, nofollow">نمایش داده نشود و لینک‌ها دنبال نشوند</option>
                </select>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-secondary bg-background px-4 py-2.5">
                <input type="checkbox" checked={sitemapEnabled} onChange={(e) => setSitemapEnabled(e.target.checked)} className="h-4 w-4 shrink-0 accent-primary" />
                <span className="font-body text-xs text-foreground">ساخت خودکار نقشهٔ سایت برای گوگل فعال باشد</span>
              </label>
              <div>
                <label className={labelCls} htmlFor="verify-google">کد تأیید گوگل</label>
                <input id="verify-google" dir="ltr" className={inputCls} value={verificationGoogle} onChange={(e) => setVerificationGoogle(e.target.value)} placeholder="فقط اگر از گوگل کد گرفته‌اید" />
              </div>
              <div>
                <label className={labelCls} htmlFor="verify-bing">کد تأیید بینگ</label>
                <input id="verify-bing" dir="ltr" className={inputCls} value={verificationBing} onChange={(e) => setVerificationBing(e.target.value)} placeholder="فقط اگر از بینگ کد گرفته‌اید" />
              </div>
            </div>
            <p className="mt-4 font-body text-[11px] leading-6 text-muted-foreground">
              اطلاعات فنی (فقط برای پشتیبانی): آدرس سرور سایت{" "}
              <code className="font-mono" dir="ltr">{appUrl}/api</code>
            </p>
          </div>
        </div>
      )}

      {/* Always-visible save bar: status on the right, save action stays in reach. */}
      <div className="sticky bottom-3 z-20 mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-secondary/60 bg-card/95 p-3 shadow-lg backdrop-blur sm:px-4">
        <div className="min-w-0 flex-1">
          {loadError || error ? (
            <div role="alert" className="flex flex-wrap items-center gap-2">
              <p className="font-body text-xs text-destructive">{loadError || error}</p>
              {loadError && (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setLoadError("");
                    setError("");
                    setSavedSnapshot(null);
                    setLoadAttempt((attempt) => attempt + 1);
                  }}
                  disabled={loading}
                  className="rounded-lg border border-secondary/70 px-3 py-1.5 font-body text-xs text-foreground hover:border-primary/60 disabled:opacity-50"
                >
                  تلاش دوباره برای بارگذاری
                </button>
              )}
            </div>
          ) : hint ? (
            <p className="font-body text-xs text-primary" role="status">{hint}</p>
          ) : isDirty ? (
            <p className="flex items-center gap-2 font-body text-xs text-foreground" role="status">
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
              تغییرات ذخیره‌نشده دارید؛ برای اعمال در سایت روی «ذخیره» بزنید.
            </p>
          ) : (
            <p className="font-body text-xs text-muted-foreground">همهٔ تغییرات ذخیره‌شده‌اند.</p>
          )}
        </div>
        <button type="button" onClick={save} disabled={saving || loading || Boolean(loadError)} className="btn-gold shrink-0">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? "در حال ذخیره…" : "ذخیره تنظیمات سایت"}
        </button>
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
