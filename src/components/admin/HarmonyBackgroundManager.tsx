"use client";

import { useState, useEffect } from "react";
import { OptimizedImage } from "@/components/ui/image";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { Upload, Loader2, Image as ImageIcon, Palette, Image as LibImage } from "lucide-react";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildHarmonyBackgroundPrompt } from "@/lib/adminImagePrompts";

const HARMONY_SLUGS = ["cotton", "silk", "sheer", "velvet"] as const;

const FALLBACK_NAMES: Record<string, string> = {
  cotton: "کتان",
  silk: "حریر",
  sheer: "تور",
  velvet: "مخمل",
};

const labelCls = "mb-1.5 block font-body text-xs text-muted-foreground";

interface SiteSettingRecord {
  id: string;
  key?: string;
  harmony_backgrounds?: Record<string, unknown>;
  harmonyBackgrounds?: Record<string, unknown>;
}

function parseBackgrounds(record: SiteSettingRecord | null | undefined): Record<string, string> {
  const raw = record?.harmony_backgrounds ?? record?.harmonyBackgrounds;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [slug, value] of Object.entries(raw)) {
    if (typeof value === "string" && value.trim()) out[slug] = value.trim();
  }
  return out;
}

/**
 * Background manager for the four fabric cards in the homepage
 * «هارمونی بافت و رنگ» section. These cards are a standalone editorial set:
 * their backgrounds are stored in SiteSetting.harmonyBackgrounds and have no
 * relationship to CurtainCategory rows.
 */
export function HarmonyBackgroundManager() {
  const [saving, setSaving] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hints, setHints] = useState<Record<string, string>>({});
  const [pickerSlug, setPickerSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [settingId, setSettingId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState<Record<string, { backgroundImage: string }>>({});

  // Confirmation for save
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  // Load the SiteSetting row that owns the harmony backgrounds.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = (await api.entities.SiteSetting.list("-updated_date", 10)) as SiteSettingRecord[];
        const main = rows.find((row) => row.key === "main") || rows[0] || null;
        if (!main?.id) throw new Error("رکورد تنظیمات سایت یافت نشد؛ ابتدا تنظیمات سایت را ذخیره کنید.");
        const backgrounds = parseBackgrounds(main);
        if (cancelled) return;
        setSettingId(main.id);
        setSaved(backgrounds);
        setFormData(
          Object.fromEntries(
            HARMONY_SLUGS.map((slug) => [slug, { backgroundImage: backgrounds[slug] || "" }]),
          ),
        );
      } catch (e) {
        if (!cancelled) setLoadError(apiErrorMessage(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateImage = (slug: string, value: string) => {
    setFormData((prev) => ({ ...prev, [slug]: { backgroundImage: value } }));
    setErrors((prev) => ({ ...prev, [slug]: "" }));
  };

  async function handleImageUpload(slug: string, file: File) {
    setUploading(slug);
    setErrors((prev) => ({ ...prev, [slug]: "" }));
    try {
      const media = await api.media.upload(file);
      const url = media.url;
      if (!url) throw new Error("آپلود پاسخ معتبری نداد");
      updateImage(slug, url);
      setHints((prev) => ({ ...prev, [slug]: "تصویر آپلود شد. برای ذخیره دکمه ذخیره را بزنید." }));
    } catch (e) {
      setErrors((prev) => ({ ...prev, [slug]: apiErrorMessage(e) }));
    } finally {
      setUploading(null);
    }
  }

  function removeImage(slug: string) {
    updateImage(slug, "");
  }

  async function save(slug: string) {
    const confirmed = await confirm({
      title: "ذخیره پس‌زمینه هارمونی",
      description: `آیا می‌خواهید تغییرات پس‌زمینه برای بافت «${FALLBACK_NAMES[slug]}» ذخیره شود؟`,
      confirmLabel: "ذخیره",
      cancelLabel: "انصراف",
      variant: "primary",
    });
    if (!confirmed) return;

    setSaving(slug);
    setErrors((prev) => ({ ...prev, [slug]: "" }));
    try {
      if (!settingId) throw new Error("رکورد تنظیمات سایت یافت نشد؛ ابتدا تنظیمات سایت را ذخیره کنید.");
      const next = { ...saved };
      const url = formData[slug]?.backgroundImage.trim();
      if (url) next[slug] = url;
      else delete next[slug];

      await api.entities.SiteSetting.update(settingId, { harmonyBackgrounds: next });
      setSaved(next);
      adminToasts.updated("پس‌زمینه هارمونی", FALLBACK_NAMES[slug]);
      setHints((prev) => ({ ...prev, [slug]: "ذخیره شد." }));
    } catch (e) {
      setErrors((prev) => ({ ...prev, [slug]: apiErrorMessage(e) }));
    } finally {
      setSaving(null);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-lg font-black text-foreground">مدیریت پس‌زمینه هارمونی بافت و رنگ</h2>
        <p className="mt-1 font-body text-xs leading-6 text-muted-foreground">
          پس‌زمینهٔ کارت‌های چهار بافت اصلی (کتان، حریر، تور، مخمل) را از اینجا مدیریت کنید.
          تصویر آپلود کنید یا از کتابخانهٔ رسانه و دستیار هوش مصنوعی انتخاب کنید؛
          بدون تصویر، کارت با تصویر پیش‌فرض خودش نمایش داده می‌شود. این بخش مستقل از
          دسته‌بندی‌های پرده است.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 font-body text-sm text-destructive">
          {loadError}
        </div>
      ) : (
        <div className="grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HARMONY_SLUGS.map((slug) => {
            const data = formData[slug] || { backgroundImage: "" };
            const hasImage = Boolean(data.backgroundImage);

            return (
              <div key={slug} className="min-w-0 rounded-2xl border border-secondary/50 bg-card p-4 sm:p-5">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Palette className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-foreground">{FALLBACK_NAMES[slug]}</h3>
                    <p className="font-body text-xs text-muted-foreground">بافت مستقل از دسته‌بندی</p>
                  </div>
                </div>

                {/* Image Upload */}
                <div className="space-y-3">
                  <label className={labelCls}>تصویر پس‌زمینه (اختیاری)</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex h-24 w-32 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
                      {data.backgroundImage ? (
                        <OptimizedImage src={data.backgroundImage} alt="" fill className="object-cover" sizes="128px" />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-2">
                      <div className="flex flex-wrap gap-2 [&>div>button]:min-h-11">
                        <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-3 py-2 font-body text-xs font-bold text-primary">
                          {uploading === slug ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {uploading === slug ? "آپلود…" : hasImage ? "تعویض" : "انتخاب"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploading === slug}
                            onChange={(e) => { const f = e.target.files?.[0] || null; e.target.value = ""; if (f) handleImageUpload(slug, f); }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setPickerSlug(slug)}
                          aria-label="انتخاب تصویر پس‌زمینه از کتابخانه رسانه"
                          title="انتخاب از کتابخانه رسانه"
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-secondary/60 bg-secondary/5 px-2 py-2 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
                          disabled={uploading === slug}
                        >
                          <LibImage className="h-3 w-3" />
                        </button>
                        <AdminAIImageAssistant
                          contextKey={`admin:fabric-library:${slug}`}
                          contextTitle={`پس‌زمینهٔ کارت بافت ${FALLBACK_NAMES[slug]}`}
                          defaultPrompt={buildHarmonyBackgroundPrompt(FALLBACK_NAMES[slug])}
                          width={1024}
                          height={768}
                          aspect="landscape"
                          disabled={uploading === slug || saving === slug}
                          compact
                          onUse={(media) => {
                            updateImage(slug, media.url);
                            setHints((previous) => ({ ...previous, [slug]: "تصویر تولیدشده انتخاب شد. برای ذخیره دکمه ذخیره را بزنید." }));
                          }}
                        />
                      </div>
                      {hasImage && (
                        <button type="button" onClick={() => removeImage(slug)} className="min-h-11 rounded-xl border border-secondary/70 px-3 py-2 text-xs text-muted-foreground hover:border-destructive hover:text-destructive">حذف تصویر</button>
                      )}
                    </div>
                  </div>
                  {errors[slug] && <p className="text-xs text-destructive">{errors[slug]}</p>}
                  {hints[slug] && <p className="text-xs text-primary">{hints[slug]}</p>}
                </div>

                {/* Preview */}
                <div className="mt-4 overflow-hidden rounded-xl border border-secondary/50">
                  <div className="relative aspect-[4/3]">
                    {data.backgroundImage ? (
                      <OptimizedImage src={data.backgroundImage} alt="پیش‌نمایش" fill className="object-cover" sizes="200px" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-secondary/30 text-xs text-muted-foreground">
                        پیش‌فرض
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
                  </div>
                  <div className="border-t border-secondary/50 bg-background/50 p-3 text-center font-body text-xs text-muted-foreground">
                    پیش‌نمایش کارت
                  </div>
                </div>

                {/* Save Button */}
                <button
                  type="button"
                  onClick={() => save(slug)}
                  disabled={saving === slug}
                  className="btn-gold mt-4 w-full justify-center"
                >
                  {saving === slug ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> در حال ذخیره…</>
                  ) : (
                    <><span>ذخیره تغییرات</span></>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {pickerSlug && (
        <MediaPicker
          open={Boolean(pickerSlug)}
          onOpenChange={(o) => {
            if (!o) setPickerSlug(null);
          }}
          mode="single"
          onSelect={(selected) => {
            const media = Array.isArray(selected) ? selected[0] : selected;
            if (media && pickerSlug) {
              updateImage(pickerSlug, media.url);
              setHints((prev) => ({ ...prev, [pickerSlug]: "تصویر از کتابخانه انتخاب شد. برای ذخیره دکمه ذخیره را بزنید." }));
            }
            setPickerSlug(null);
          }}
          title="انتخاب تصویر پس‌زمینه از کتابخانه"
          aiContext={{
            key: `admin:fabric-library:${pickerSlug}`,
            title: `پس‌زمینهٔ کارت بافت ${FALLBACK_NAMES[pickerSlug]}`,
            defaultPrompt: buildHarmonyBackgroundPrompt(FALLBACK_NAMES[pickerSlug]),
            aspect: "landscape",
          }}
        />
      )}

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
    </div>
  );
}
