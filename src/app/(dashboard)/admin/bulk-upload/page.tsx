"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UploadCloud, X, Loader2, Check, Package, Image as LibImage } from "lucide-react";
import { api } from "@/api";
import { request } from "@/api/core";
import { compressImage } from "@/lib/compressImage";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToast, adminToasts } from "@/lib/adminToast";
import { Card } from "@/components/ui/card";
import { OptimizedImage } from "@/components/ui/image";
import { useCurtainCategories } from "@/hooks/useCurtainCategories";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildCurtainSwatchPrompt } from "@/lib/adminImagePrompts";

interface BulkItem {
  id: string;
  image: string;
  code: string;
  name: string;
  color: string;
  color_code: string;
  status: "pending" | "creating" | "created" | "failed";
  error?: string;
  targetCategory?: string;
  targetSubcategory?: string;
  duplicateCode?: string;
}

interface CurtainModelRecord {
  id?: string;
  code?: string;
  name?: string;
  category_slug?: string;
  subcategory?: string | null;
  color?: string | null;
  color_code?: string | null;
  image?: string | null;
}

type CreateRecord = {
  code: string;
  name: string;
  category_slug: string;
  subcategory?: string;
  color?: string;
  color_code?: string;
  image: string;
};

function sameModelRecord(existing: CurtainModelRecord, record: CreateRecord): boolean {
  const sameOptionalValue = (left: unknown, right: unknown) => (left || null) === (right || null);
  return (
    existing.code === record.code &&
    existing.name === record.name &&
    existing.category_slug === record.category_slug &&
    sameOptionalValue(existing.subcategory, record.subcategory) &&
    sameOptionalValue(existing.color, record.color) &&
    sameOptionalValue(existing.color_code, record.color_code) &&
    sameOptionalValue(existing.image, record.image)
  );
}

export default function AdminBulkUploadPage() {
  const { categories, loading: catsLoading } = useCurtainCategories();
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [subcategory, setSubcategory] = useState<string>("");
  const [items, setItems] = useState<BulkItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const creatingRef = useRef(false);
  const [bulkPickerOpen, setBulkPickerOpen] = useState(false);

  // Confirmation for bulk create
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  useEffect(() => {
    (async () => {
      if (categories.length) {
        setSelectedCategory(categories[0]?.slug || "");
      }
    })();
  }, [categories]);

  const category = categories.find((c) => c.slug === selectedCategory);
  const createdCount = items.filter((item) => item.status === "created").length;
  const failedCount = items.filter((item) => item.status === "failed").length;
  const remainingCount = items.filter((item) => item.status !== "created" && item.code.trim()).length;

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      if (creating) return;
      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
      if (!files.length) return;
      setUploading(true);
      try {
        const uploaded: BulkItem[] = [];
        for (const file of files) {
          const compressed = await compressImage(file);
          const media = await api.media.upload(compressed);
          const file_url = media.url;
          if (!file_url) throw new Error("آپلود پاسخ معتبری نداد");
          uploaded.push({
            id: Math.random().toString(36).slice(2),
            image: file_url,
            code: "",
            name: "",
            color: "",
            color_code: "",
            status: "pending",
          });
        }
        setItems((prev) => [...prev, ...uploaded]);
      } catch (e) {
        const msg = apiErrorMessage(e);
        adminToast("error", "بارگذاری تصویر", msg);
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [creating]
  );

  const updateItem = useCallback(
    (id: string, field: keyof BulkItem, value: string) => {
      setItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? {
                ...it,
                [field]: value,
                ...(field === "code" ? { status: "pending" as const, error: undefined, duplicateCode: undefined } : {}),
              }
            : it,
        ),
      );
    },
    []
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const autoNumber = useCallback(() => {
    const prefix = (selectedCategory || "MD").slice(0, 3).toUpperCase();
    setItems((prev) =>
      prev.map((it, i) => ({
        ...it,
        code: it.code || `${prefix}-${String(i + 1).padStart(3, "0")}`,
      }))
    );
  }, [selectedCategory]);

  const handleBulkCreate = useCallback(async () => {
    if (creatingRef.current || !selectedCategory) return;
    const retryable = items.filter((item) => item.status !== "created");
    const valid = retryable.filter((item) => item.code.trim() && item.image);
    if (!valid.length) {
      setItems((prev) =>
        prev.map((item) =>
          item.status === "created" || item.code.trim()
            ? item
            : { ...item, status: "failed", error: "برای ثبت این تصویر، کد لازم است." },
        ),
      );
      adminToast("error", "ثبت گروهی", "برای هر تصویرِ ثبت‌نشده کد وارد کنید.");
      return;
    }

    const confirmed = await confirm({
      title: "ثبت گروهی پارچه‌های کاتالوگ",
      description: `آیا مطمئن هستید که می‌خواهید ${valid.length} پارچه را ثبت کنید؟ موارد موفق قبلی دوباره ارسال نمی‌شوند و فقط موارد باقی‌مانده بررسی خواهند شد.`,
      confirmLabel: "ثبت گروهی",
      cancelLabel: "انصراف",
      variant: "primary",
    });
    if (!confirmed) return;

    creatingRef.current = true;
    setCreating(true);
    const updateResult = (id: string, status: BulkItem["status"], error?: string) => {
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status, error } : item)));
    };
    let successfulThisRun = 0;
    const lookupByCodeAndCategory = async (record: CreateRecord): Promise<CurtainModelRecord[]> => {
      const params = new URLSearchParams({
        sort_by: "-created_date",
        limit: "500",
        filter: JSON.stringify({ code: record.code, category_slug: record.category_slug }),
      });
      const response = await request<unknown>(`/entities/CurtainModel?${params}`);
      const rows: unknown[] | null = Array.isArray(response)
        ? response
        : response &&
            typeof response === "object" &&
            "items" in response &&
            Array.isArray((response as { items: unknown[] }).items)
          ? (response as { items: unknown[] }).items
          : null;
      if (!rows || rows.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
        throw new Error("پاسخ جست‌وجوی کد در دستهٔ مقصد معتبر نیست؛ وضعیت ثبت قابل تأیید نیست.");
      }
      return rows as CurtainModelRecord[];
    };

    try {
      const missingCodeIds = new Set(retryable.filter((item) => !item.code.trim()).map((item) => item.id));
      setItems((prev) =>
        prev.map((item) =>
          missingCodeIds.has(item.id)
            ? { ...item, status: "failed", error: "برای ثبت این تصویر، کد لازم است." }
            : item,
        ),
      );

      const submittedCodes = new Set<string>();
      for (const item of valid) {
        const code = item.code.trim();
        const targetCategory = item.targetCategory || selectedCategory;
        const targetSubcategory = item.targetCategory
          ? item.targetSubcategory || undefined
          : subcategory || undefined;
        if (item.duplicateCode === code) {
          updateResult(item.id, "failed", "این کد در همین دسته بیش از یک‌بار در فهرست ثبت وارد شده است؛ کد این قلم را تغییر دهید.");
          continue;
        }
        const record: CreateRecord = {
          code,
          name: item.name.trim() || code,
          category_slug: targetCategory,
          subcategory: targetSubcategory,
          color: item.color.trim() || undefined,
          color_code: item.color_code.trim() || undefined,
          image: item.image,
        };

        if (submittedCodes.has(`${targetCategory}\u0000${code}`)) {
          setItems((prev) =>
            prev.map((current) =>
              current.id === item.id
                ? {
                    ...current,
                    status: "failed",
                    error: "این کد در همین دسته بیش از یک‌بار در فهرست ثبت وارد شده است؛ کد این قلم را تغییر دهید.",
                    targetCategory,
                    targetSubcategory: targetSubcategory || "",
                    duplicateCode: code,
                  }
                : current,
            ),
          );
          continue;
        }
        submittedCodes.add(`${targetCategory}\u0000${code}`);
        setItems((prev) =>
          prev.map((current) =>
            current.id === item.id
              ? {
                  ...current,
                  status: "creating",
                  error: undefined,
                  targetCategory,
                  targetSubcategory: targetSubcategory || "",
                }
              : current,
          ),
        );

        try {
          const existing = await lookupByCodeAndCategory(record);
          if (existing.length > 0) {
            if (existing.length === 1 && sameModelRecord(existing[0], record)) {
              updateResult(item.id, "created");
              successfulThisRun += 1;
            } else {
              updateResult(item.id, "failed", "این کد در دستهٔ مقصد از قبل وجود دارد، اما اطلاعاتش با این تصویر یکی نیست؛ برای جلوگیری از ثبت تکراری، ارسال نشد.");
            }
            continue;
          }

          const createdRecord = (await api.entities.CurtainModel.create(record)) as CurtainModelRecord;
          if (!createdRecord?.id) throw new Error("پاسخ ایجاد، شناسهٔ رکورد نداشت.");
          updateResult(item.id, "created");
          successfulThisRun += 1;
        } catch (createError) {
          try {
            const afterAttempt = await lookupByCodeAndCategory(record);
            if (afterAttempt.length === 1 && sameModelRecord(afterAttempt[0], record)) {
              updateResult(item.id, "created");
              successfulThisRun += 1;
            } else if (afterAttempt.length > 0) {
              updateResult(item.id, "failed", "پس از خطا، کدی در دستهٔ مقصد پیدا شد اما جزئیات با این تصویر مطابقت نداشت؛ برای جلوگیری از تکرار دوباره ارسال نشد.");
            } else {
              updateResult(item.id, "failed", apiErrorMessage(createError));
            }
          } catch {
            updateResult(item.id, "failed", `${apiErrorMessage(createError)} نتیجهٔ سرور قابل بررسی نشد؛ پیش از retry دوباره وضعیت همین کد بررسی خواهد شد.`);
          }
        }
      }

      if (successfulThisRun > 0) {
        adminToasts.created("پارچهٔ کاتالوگ", `${successfulThisRun} مورد ثبت یا تأیید شد`);
      }
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }, [items, selectedCategory, subcategory, confirm]);

  if (catsLoading) {
    return (
      <div className="bg-background min-h-dvh flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="bg-background min-h-dvh">
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-5 sm:py-8 lg:px-10 lg:py-12">
        <div className="mb-6">
          <h1 className="font-display text-xl font-black text-foreground">بارگذاری گروهی پارچه</h1>
          <p className="mt-1 font-body text-xs text-muted-foreground">
            تصاویر پارچه را به‌صورت یکجا بارگذاری کنید و به دسته‌بندی موردنظر اختصاص دهید.
          </p>
        </div>

        {/* انتخاب دسته‌بندی مقصد */}
        <Card className="mb-6 p-4 sm:p-5">
          <p className="mb-3 font-display text-xs font-bold text-foreground">دسته‌بندی مقصد</p>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.slug}
                disabled={creating}
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  setSubcategory("");
                }}
                className={`min-h-11 rounded-full border px-4 py-2 font-body text-xs transition-colors ${
                  selectedCategory === cat.slug
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-secondary/60 text-muted-foreground hover:border-primary/60"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
          {category?.subcategories?.length && category.subcategories.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 font-body text-[11px] text-muted-foreground">زیردسته (اختیاری)</p>
              <div className="flex flex-wrap gap-2">
                {category.subcategories.map((sub) => (
                  <button
                    key={sub.slug}
                    disabled={creating}
                    onClick={() => setSubcategory(sub.slug)}
                    className={`min-h-11 rounded-full border px-3.5 py-2 font-body text-xs transition-colors ${
                      subcategory === sub.slug
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-secondary/60 text-muted-foreground hover:border-primary/50"
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* ناحیه بارگذاری */}
        <Card className="mb-6 p-3 sm:p-5">
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFiles(e.dataTransfer.files);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-secondary/60 bg-card/40 p-5 text-center transition-colors hover:border-primary/60 sm:p-10"
          >
            {uploading ? (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            ) : (
              <UploadCloud className="h-8 w-8 text-muted-foreground" />
            )}
            <p className="mt-3 font-display text-sm font-bold text-foreground">
              {uploading ? "در حال بارگذاری…" : "تصاویر پارچه را اینجا بکشید یا کلیک کنید"}
            </p>
            <p className="mt-1 font-body text-[11px] text-muted-foreground">
              می‌توانید چندین تصویر را همزمان انتخاب کنید
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              disabled={uploading || creating}
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => setBulkPickerOpen(true)}
              onClickCapture={(e) => e.stopPropagation()}
              className="mt-4 inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl border border-secondary/60 bg-secondary/5 px-4 py-2 font-body text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
              disabled={uploading || creating}
            >
              <LibImage className="h-4 w-4" /> انتخاب از کتابخانه رسانه
            </button>
          </div>
          <div className="mt-4 flex justify-center [&>div>button]:min-h-11">
            <AdminAIImageAssistant
              contextKey="admin:bulk-upload:fabric-swatch"
              contextTitle={`نمونهٔ پارچه برای ${category?.name || "دستهٔ انتخاب‌شده"}`}
              defaultPrompt={buildCurtainSwatchPrompt(category?.name || selectedCategory, subcategory || undefined)}
              width={1024}
              height={1024}
              aspect="square"
              disabled={uploading || creating || !selectedCategory}
              onUse={(media) => {
                setItems((previous) => [
                  ...previous,
                  {
                    id: globalThis.crypto.randomUUID(),
                    image: media.url,
                    code: "",
                    name: "",
                    color: "",
                    color_code: "",
                    status: "pending",
                    targetCategory: selectedCategory,
                    targetSubcategory: subcategory,
                  },
                ]);
              }}
            />
          </div>
        </Card>

        {/* فهرست پارچه‌های آماده ثبت */}
        {items.length > 0 && (
          <Card className="mb-6 p-3 sm:p-5">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-display text-xs font-bold text-foreground">
                  {items.length} پارچه آماده ثبت
                </span>
                {(createdCount > 0 || failedCount > 0) && (
                  <span className="font-body text-[11px] text-muted-foreground" aria-live="polite">
                    {createdCount} موفق · {failedCount} ناموفق
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={autoNumber}
                  disabled={creating}
                  className="min-h-11 rounded-lg border border-secondary/60 px-3 py-2 font-body text-[11px] text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
                >
                  شماره‌گذاری خودکار
                </button>
                <button
                  onClick={() => setItems([])}
                  disabled={creating}
                  className="min-h-11 rounded-lg border border-secondary/60 px-3 py-2 font-body text-[11px] text-muted-foreground transition-colors hover:border-destructive/60 hover:text-destructive"
                >
                  پاک کردن همه
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((it) => (
                <div key={it.id} className="min-w-0 rounded-xl border border-secondary/60 bg-card p-3">
                  <div className="relative mb-3 h-28">
                    <OptimizedImage
                      src={it.image}
                      alt={it.code || "پارچه"}
                      fill
                      className="rounded-lg object-cover"
                      sizes="100vw"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(it.id)}
                      disabled={creating}
                      aria-label="حذف تصویر از صف بارگذاری"
                      className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-background/80 backdrop-blur-md transition-colors hover:bg-destructive hover:text-destructive-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div
                    role="status"
                    aria-live="polite"
                    className={`mb-2 rounded-lg px-2.5 py-2 font-body text-[11px] ${
                      it.status === "created"
                        ? "bg-primary/10 text-primary"
                        : it.status === "failed"
                          ? "bg-destructive/10 text-destructive"
                          : "bg-secondary/10 text-muted-foreground"
                    }`}
                  >
                    {it.status === "created" ? (
                      <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" /> موفق: ثبت شد یا رکورد یکسان از قبل موجود بود.</span>
                    ) : it.status === "creating" ? (
                      "در حال بررسی و ثبت…"
                    ) : it.status === "failed" ? (
                      "ناموفق: این قلم ثبت نشد و برای retry نگه داشته شده است."
                    ) : (
                      "در انتظار ثبت"
                    )}
                    {it.error && <p role="alert" className="mt-1">{it.error}</p>}
                    {it.targetCategory && (
                      <p className="mt-1 text-muted-foreground">
                        مقصد این قلم: {categories.find((cat) => cat.slug === it.targetCategory)?.name || it.targetCategory}
                        {it.targetSubcategory ? ` / ${it.targetSubcategory}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={it.code}
                      onChange={(e) => updateItem(it.id, "code", e.target.value)}
                      placeholder="کد"
                      disabled={creating || it.status === "created"}
                      className="min-h-11 w-full min-w-0 rounded-lg border border-secondary/60 bg-background px-2.5 py-2 font-body text-sm text-foreground outline-none focus:border-primary"
                    />
                    <input
                      type="text"
                      value={it.name}
                      onChange={(e) => updateItem(it.id, "name", e.target.value)}
                      placeholder="نام (اختیاری)"
                      disabled={creating || it.status === "created"}
                      className="min-h-11 w-full min-w-0 rounded-lg border border-secondary/60 bg-background px-2.5 py-2 font-body text-sm text-foreground outline-none focus:border-primary"
                    />
                    <input
                      type="text"
                      value={it.color}
                      onChange={(e) => updateItem(it.id, "color", e.target.value)}
                      placeholder="رنگ (اختیاری)"
                      disabled={creating || it.status === "created"}
                      className="min-h-11 w-full min-w-0 rounded-lg border border-secondary/60 bg-background px-2.5 py-2 font-body text-sm text-foreground outline-none focus:border-primary"
                    />
                    <input
                      type="text"
                      value={it.color_code}
                      onChange={(e) => updateItem(it.id, "color_code", e.target.value)}
                      placeholder="کد رنگ hex"
                      disabled={creating || it.status === "created"}
                      className="min-h-11 w-full min-w-0 rounded-lg border border-secondary/60 bg-background px-2.5 py-2 font-body text-sm text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleBulkCreate}
              disabled={creating || !selectedCategory || !items.some((item) => item.status !== "created")}
              className="btn-gold mt-5 w-full justify-center sm:w-auto"
            >
              {creating ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> در حال ثبت…</>
              ) : (
                <><Package className="h-4 w-4" /> {failedCount ? "تلاش مجدد / ثبت باقی‌مانده" : "ثبت گروهی"} {remainingCount} پارچه</>
              )}
            </button>
            <p className="mt-3 max-w-3xl font-body text-[11px] leading-6 text-muted-foreground">
              نتیجهٔ هر تصویر جداگانه نمایش داده می‌شود؛ پس از خطای جزئی، موارد موفق دوباره ارسال نمی‌شوند. API فعلی کلید idempotency یا قید یکتای سمت سرور برای کد مدل ندارد؛ پیش و پس از درخواست، نتیجه با کد و دسته بررسی می‌شود. این بررسی از retry معمول جلوگیری می‌کند، اما جای قید یکتا را در دو ارسال همزمان از مرورگرهای مختلف نمی‌گیرد.
            </p>
          </Card>
        )}

        {items.length === 0 && (
          <Card className="p-5 text-center sm:p-10">
            <UploadCloud className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 font-body text-sm text-muted-foreground">
              هنوز تصویری بارگذاری نشده است. تصاویر پارچه را از کاتالوگ فیزیکی انتخاب کنید.
            </p>
          </Card>
        )}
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
        open={bulkPickerOpen}
        onOpenChange={setBulkPickerOpen}
        mode="multi"
        onSelect={(selected) => {
          const mediaList = Array.isArray(selected) ? selected : [selected];
          const newItems = mediaList.map((media) => ({
            id: Math.random().toString(36).slice(2),
            image: media.url,
            code: "",
            name: "",
            color: "",
            color_code: "",
            status: "pending" as const,
          }));
          setItems((prev) => [...prev, ...newItems]);
        }}
        title="انتخاب تصاویر از کتابخانه برای بارگذاری گروهی"
        aiContext={{
          key: "admin:bulk-upload:fabric-swatch",
          title: `نمونهٔ پارچه برای ${category?.name || "دستهٔ انتخاب‌شده"}`,
          defaultPrompt: buildCurtainSwatchPrompt(category?.name || selectedCategory, subcategory || undefined),
          aspect: "square",
        }}
      />
    </div>
  );
}
