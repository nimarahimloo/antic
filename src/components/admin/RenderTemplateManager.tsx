"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Upload, Trash2, Image as LibImage, WandSparkles } from "lucide-react";
import { api } from "@/api";
import { filterInstallCategories } from "@/lib/installCategories";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { OptimizedImage } from "@/components/ui/image";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildRenderTemplatePrompt } from "@/lib/adminImagePrompts";

interface CurtainCategoryItem {
  id?: string;
  name: string;
  slug: string;
}

interface RenderTemplateRow {
  id: string;
  style: string;
  image: string;
}

export function RenderTemplateManager() {
  const [categories, setCategories] = useState<CurtainCategoryItem[]>([]);
  const [templates, setTemplates] = useState<RenderTemplateRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [pickerSlug, setPickerSlug] = useState<string | null>(null);

  // Confirmation dialog for template removal
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  const installCats = useMemo(
    () => filterInstallCategories(categories),
    [categories],
  );

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cats, tpls] = await Promise.all([
        api.entities.CurtainCategory.list("order", 200).catch(() => [] as CurtainCategoryItem[]),
        api.entities.RenderTemplate.list("-updated_date", 200).catch(() => [] as RenderTemplateRow[]),
      ]);
      setCategories((Array.isArray(cats) ? cats : []) as CurtainCategoryItem[]);
      setTemplates((Array.isArray(tpls) ? tpls : []) as RenderTemplateRow[]);
    } catch {
      setError("بارگذاری ناموفق بود");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await reload();
    })();
  }, [reload]);

  const rowOf = useCallback(
    (slug: string) => {
      const key = String(slug || "").toLowerCase();
      return templates.find((r) => String(r.style || "").toLowerCase() === key);
    },
    [templates],
  );

  const imageOf = useCallback(
    (slug: string) => rowOf(slug)?.image || null,
    [rowOf],
  );

  const covered = useMemo(
    () => installCats.filter((c) => imageOf(c.slug)).length,
    [installCats, imageOf],
  );

  const uploadSingle = async (cat: CurtainCategoryItem, file: File) => {
    const media = await api.media.upload(file);
    const url = media.url;
    if (!url) throw new Error("آپلود ناموفق");

    const existing = rowOf(cat.slug);
    if (existing) {
      await api.entities.RenderTemplate.update(existing.id, {
        style: cat.slug,
        image: url,
      });
    } else {
      await api.entities.RenderTemplate.create({ style: cat.slug, image: url });
    }

  };

  const saveFromLibrary = async (cat: CurtainCategoryItem, url: string) => {
    const existing = rowOf(cat.slug);
    if (existing) {
      await api.entities.RenderTemplate.update(existing.id, { style: cat.slug, image: url });
    } else {
      await api.entities.RenderTemplate.create({ style: cat.slug, image: url });
    }

  };

  const handleMultiUpload = async (cat: CurtainCategoryItem, files: File[]) => {
    if (!files.length) return;
    setBusy(cat.slug);
    setError("");
    try {
      for (const file of files) {
        await uploadSingle(cat, file);
      }
      adminToasts.uploaded("قالب سبز", cat.name);
      await reload();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const [seeding, setSeeding] = useState(false);
  const handleSeedFromSource = async () => {
    setSeeding(true);
    setError("");
    setOkMsg("");
    try {
      const res = (await api.render.seedSourceTemplates()) as {
        seeded?: number;
        kept?: number;
        results?: Array<{ slug: string; status: string }>;
      };
      await reload();
      const seededCount = res?.seeded ?? 0;
      setOkMsg(
        seededCount > 0
          ? `${seededCount} دسته از تصاویر سبز سورس تکمیل شد.`
          : "همه دسته‌ها قالب سبز دارند؛ چیزی برای تکمیل نبود.",
      );
      adminToasts.success(`قالب‌های سبز سورس: ${seededCount} دسته تکمیل شد.`);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSeeding(false);
    }
  };

  const handleRemove = async (cat: CurtainCategoryItem) => {
    const confirmed = await confirm({
      title: "حذف قالب سبز",
      description: `آیا مطمئن هستید که می‌خواهید قالب سبز دسته «${cat.name}» حذف شود؟ این کار باعث می‌شود مدل‌های این دسته بدون قالب رندر شوند.`,
      confirmLabel: "حذف",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    const existing = rowOf(cat.slug);
    if (existing) {
      setBusy(cat.slug);
      setError("");
      setOkMsg("");
      try {
        await api.entities.RenderTemplate.delete(existing.id);
        await reload();
        setOkMsg("قالب حذف شد.");
        adminToasts.deleted("قالب سبز", cat.name);
      } catch (e) {
        setError(apiErrorMessage(e));
      } finally {
        setBusy(null);
      }
    }
  };

  if (loading) {
    return (
      <div className="mt-6 flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-2xl border border-secondary/60 bg-card p-3 sm:p-5">
      <div className="mb-3">
        <span className="eyebrow mb-2 block">قالب سبز (chroma) — دسته‌های فنی</span>
        <p className="max-w-3xl break-words text-xs leading-6 text-muted-foreground">
          برای هر دسته یک <strong>عکس باکیفیت با ناحیه پارچه سبز chroma</strong> آپلود کنید (مثل رومن تاشو، زبرا نواری، پنل، کرکره).
          بدون این قالب، رندر مدل‌ها ضعیف یا کارتونی می‌شود. دسته‌های خالی را می‌توانید با تصاویر
          سبز پنجره که در سورس پروژه موجود است، خودکار تکمیل کنید؛ قالب‌های موجود دست‌نخورده می‌مانند.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-xs text-muted-foreground">
            پوشش: <strong>{covered}/{installCats.length}</strong> دسته دارای قالب سبز
          </p>
          {installCats.length > 0 && covered < installCats.length && (
            <button
              type="button"
              onClick={() => void handleSeedFromSource()}
              disabled={seeding}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-60"
            >
              {seeding ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <WandSparkles className="h-4 w-4" aria-hidden />
              )}
              تکمیل قالب‌های سبز از تصاویر سورس
            </button>
          )}
        </div>
        <p className="mt-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-2 text-xs leading-5 text-muted-foreground">
          تصویر AI ممکن است سبز #00FF00 کاملاً تخت نسازد. پیش از استفاده، preview را از نظر ماسک سبز خالص، نبود سبزی روی قاب و لبه‌های تمیز بازبینی کنید؛ خروجی مدل جای اندازه‌گیری فیزیکی قالب را نمی‌گیرد.
        </p>
      </div>

      {error && <p className="mb-3 text-xs text-destructive">{error}</p>}
      {okMsg && <p className="mb-3 text-xs text-primary">{okMsg}</p>}

      {!installCats.length ? (
        <p className="rounded-xl border border-dashed border-secondary/70 p-6 text-center text-xs text-muted-foreground">
          دسته‌ای برای رندر پیدا نشد. دسته‌های واقعی پرده را با slug معتبر در کاتالوگ ثبت کنید.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {installCats.map((cat) => {
            const img = imageOf(cat.slug) ?? undefined;
            const hasImg = Boolean(img);
            return (
              <div
                key={cat.id || cat.slug}
                className="min-w-0 rounded-xl border border-secondary/60 bg-background p-3 sm:p-2"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-secondary/30">
                  {hasImg ? (
                    <OptimizedImage
                      src={img}
                      alt={cat.name}
                      fill
                      className="object-cover"
                      sizes="192px"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center">
                      <Upload className="h-5 w-5 text-muted-foreground/50" />
                      <span className="text-xs leading-4 text-muted-foreground">
                        هنوز قالب سبز ندارد
                      </span>
                    </div>
                  )}
                  {hasImg && (
                    <span className="absolute right-2 top-2 rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                      پرده سبز
                    </span>
                  )}
                </div>
                <p className="mt-2 break-words text-xs font-bold text-foreground">{cat.name}</p>
                <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground" dir="ltr">
                  {cat.slug}
                </p>
                <div className="mt-2 flex flex-wrap items-stretch gap-2 [&>div>button]:min-h-11">
                  <div className="min-w-0 flex-1">
                    <input
                      type="file"
                      id={`upload-${cat.slug}`}
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={busy === cat.slug}
                      onChange={(e) => {
                        const list = [...(e.target.files || [])];
                        e.target.value = "";
                        if (list.length) void handleMultiUpload(cat, list);
                      }}
                    />
                    <label
                      htmlFor={`upload-${cat.slug}`}
                      className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-primary/50 px-2 py-2 text-center text-xs font-bold leading-4 text-primary disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {busy === cat.slug ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      {hasImg ? "تعویض عکس" : "آپلود قالب سبز"}
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickerSlug(cat.slug)}
                    aria-label="انتخاب قالب سبز از کتابخانه رسانه"
                    title="انتخاب از کتابخانه رسانه"
                    className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-lg border border-secondary/60 bg-secondary/5 px-3 py-2 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
                    disabled={busy === cat.slug}
                  >
                    <LibImage className="h-3 w-3" />
                  </button>
                  <AdminAIImageAssistant
                    contextKey={`admin:render-template:${cat.slug}`}
                    contextTitle={`قالب سبز رندر · ${cat.name}`}
                    defaultPrompt={buildRenderTemplatePrompt(cat.name, cat.slug)}
                    width={1024}
                    height={768}
                    aspect="landscape"
                    disabled={busy === cat.slug}
                    compact
                    onUse={async (media) => {
                      setBusy(cat.slug);
                      setError("");
                      try {
                        await saveFromLibrary(cat, media.url);
                        await reload();
                        setOkMsg("قالب تولیدشده ثبت شد؛ پیش از اتکا به رندر، خلوص ماسک chroma را دستی کنترل کنید.");
                      } catch (e) {
                        setError(apiErrorMessage(e));
                      } finally {
                        setBusy(null);
                      }
                    }}
                  />
                  {hasImg && (
                    <button
                      type="button"
                      disabled={busy === cat.slug}
                      onClick={() => handleRemove(cat)}
                      aria-label="حذف قالب"
                      className="min-h-11 min-w-11 rounded-lg border border-secondary/70 px-3 text-muted-foreground hover:border-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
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
            const selectedSlug = pickerSlug;
            setPickerSlug(null);
            if (!media || !selectedSlug) return;
            const cat = categories.find((c) => c.slug === selectedSlug);
            if (!cat) return;

            setBusy(selectedSlug);
            setError("");
            void saveFromLibrary(cat, media.url)
              .then(() => reload())
              .then(() => setOkMsg("ذخیره شد."))
              .catch((e) => setError(apiErrorMessage(e)))
              .finally(() => setBusy(null));
          }}
          title="انتخاب قالب سبز از کتابخانه"
          aiContext={{
            key: `admin:render-template:${pickerSlug}`,
            title: `قالب سبز رندر · ${categories.find((category) => category.slug === pickerSlug)?.name || pickerSlug}`,
            defaultPrompt: buildRenderTemplatePrompt(
              categories.find((category) => category.slug === pickerSlug)?.name || pickerSlug,
              pickerSlug,
            ),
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
