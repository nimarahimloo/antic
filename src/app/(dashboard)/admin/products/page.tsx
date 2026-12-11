"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, Upload, Image as LibImage } from "lucide-react";
import { api } from "@/api";
import { compressImage } from "@/lib/compressImage";
import { apiErrorMessage } from "@/lib/apiError";
import { MediaPicker } from "@/components/media/MediaPicker";
import { OptimizedImage } from "@/components/ui/image";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { RecordPreviewDialog } from "@/components/admin/RecordPreviewDialog";
import { buildProductImagePrompt } from "@/lib/adminImagePrompts";

const GALLERY_MAX = 20;
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

type ProductMediaItem =
  | string
  | { image?: { url?: string | null } | null; url?: string | null };

interface Product {
  id: string;
  name: string;
  plainDescription?: string;
  visible?: boolean;
  mainCategoryId?: string | null;
  media?: {
    main?: { image?: { url?: string | null } | null } | null;
    itemsInfo?: { items?: ProductMediaItem[] | null } | null;
  } | null;
}

interface Category {
  id: string;
  name: string;
  slug?: string;
}

interface Collection {
  id: string;
  title: string;
}

function authHeaders() {
  return { "Content-Type": "application/json" };
}

function extractGallery(p: Product): string[] {
  const items = p.media?.itemsInfo?.items || [];
  const main = p.media?.main?.image?.url || "";
  const urls = items
    .map((item) => (typeof item === "string" ? item : item.image?.url || item.url || null))
    .filter((url): url is string => Boolean(url) && url !== main);
  return [...new Set(urls)];
}

async function uploadOne(file: File) {
  if (!file) throw new Error("فایلی انتخاب نشد");
  let toSend = file;
  try {
    toSend = await compressImage(file);
  } catch {
    toSend = file;
  }
  const media = await api.media.upload(toSend);
  const url = media.url;
  if (!url) throw new Error("آپلود پاسخ معتبری نداد");
  return url;
}

const empty = {
  name: "",
  description: "",
  image: "",
  gallery: [] as string[],
  categoryId: "",
  collectionIds: [] as string[],
  visible: true,
};

export default function AdminProductsPage() {
  const [rows, setRows] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<typeof empty>(empty);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [hint, setHint] = useState("");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError("");
    Promise.all([
      fetch(`${process.env.NEXT_PUBLIC_API_BASE || "/api"}/catalog/admin/products`, { headers: authHeaders() }).then((r) => {
        if (!r.ok) throw new Error("load");
        return r.json() as Promise<Product[]>;
      }),
      fetch(`${process.env.NEXT_PUBLIC_API_BASE || "/api"}/catalog/categories?limit=200`)
        .then((r) => {
          if (!r.ok) throw new Error("load categories");
          return r.json() as Promise<{ categories: Category[] }>;
        })
        .then((data) => data?.categories ?? []),
      fetch(`${process.env.NEXT_PUBLIC_API_BASE || "/api"}/entities/Collection?sort_by=order&limit=500`, { headers: authHeaders() })
        .then((r) => {
          if (!r.ok) throw new Error("load collections");
          return r.json() as Promise<Collection[]>;
        })
        .catch((err) => {
          setLoadError("بارگذاری مجموعه‌ها ناموفق بود؛ بدون مجموعه امکان ذخیره محصول وجود ندارد.");
          throw err;
        }),
    ])
      .then(([products, categories, collectionsData]) => {
        setRows(Array.isArray(products) ? products : []);
        setCats(Array.isArray(categories) ? categories : []);
        setCollections(Array.isArray(collectionsData) ? collectionsData : []);
      })
      .catch((err) => {
        console.error("Failed to load products:", err);
        setRows([]);
        setLoadError(apiErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, [load]);

  function openNew() {
    setForm({ ...empty, gallery: [] });
    setEditing({} as Product);
    setError("");
    setHint("");
  }

  function openEdit(p: Product) {
    // Load catalogue fields and collection relations
    setForm({
      name: p.name || "",
      description: (String(p.plainDescription || "")).replace(/<[^>]+>/g, ""),
      image: p.media?.main?.image?.url || "",
      gallery: extractGallery(p),
      categoryId: p.mainCategoryId || "",
      visible: p.visible !== false,
      collectionIds: [],
    });
    setEditing(p);
    setError("");
    setHint("");

    // Fetch collections from the new CollectionProduct relation
    fetch(`${process.env.NEXT_PUBLIC_API_BASE || "/api"}/catalog/admin/products/${p.id}/collections`, { headers: authHeaders() })
      .then(r => r.json())
      .then(data => {
        if (data?.collections) {
          const collectionIds = data.collections.map((c: Collection) => c.id);
          setForm((f) => ({ ...f, collectionIds }));
        }
      })
      .catch(() => {});
  }

  function closeModal() {
    setEditing(null);
    setError("");
    setHint("");
    setUploadingCover(false);
    setUploadingGallery(false);
  }

  async function uploadCover(file: File) {
    if (!file) return;
    setUploadingCover(true);
    setError("");
    setHint("");
    try {
      const url = await uploadOne(file);
      setForm((f) => ({ ...f, image: url }));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setUploadingCover(false);
    }
  }

  async function uploadGalleryFiles(fileList: File[]) {
    const files = fileList.filter(Boolean);
    if (!files.length) {
      setError("فایلی انتخاب نشد");
      return;
    }
    setUploadingGallery(true);
    setError("");
    setHint("");
    try {
      const urls: string[] = [];
      for (const file of files) {
        try {
          urls.push(await uploadOne(file));
        } catch (e) {
          setError(apiErrorMessage(e));
        }
      }
      if (!urls.length) throw new Error("آپلود گالری ناموفق بود");
      setForm((f) => {
        const cur = Array.isArray(f.gallery) ? f.gallery : [];
        const next = [...cur, ...urls].slice(0, GALLERY_MAX);
        return { ...f, gallery: next };
      });
      const curLen = Array.isArray(form.gallery) ? form.gallery.length : 0;
      if (curLen + urls.length > GALLERY_MAX) {
        setHint(`حداکثر ${GALLERY_MAX} تصویر؛ فقط بخشی اضافه شد.`);
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setUploadingGallery(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!String(form.name).trim()) {
      setError("نام الزامی است");
      return;
    }
    if (!Array.isArray(form.collectionIds) || form.collectionIds.length === 0) {
      setError("انتخاب حداقل یک مجموعه برای هر محصول الزامی است.");
      return;
    }
    setSaving(true);
    setError("");
    const body = {
      name: form.name,
      description: form.description ? `<p>${form.description}</p>` : "",
      image: form.image || null,
      gallery: Array.isArray(form.gallery) ? form.gallery.filter(Boolean).slice(0, GALLERY_MAX) : [],
      categoryId: form.categoryId || null,
      visible: form.visible,
      collectionIds: Array.isArray(form.collectionIds) ? form.collectionIds : [],
    };
    try {
      const API = process.env.NEXT_PUBLIC_API_BASE || "/api";
      const url = editing?.id
        ? `${API}/catalog/admin/products/${editing.id}`
        : `${API}/catalog/admin/products`;
      const res = await fetch(url, {
        method: editing?.id ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "ذخیره ناموفق");
      }
      closeModal();
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Product) {
    if (!window.confirm(`حذف «${String(p.name)}»؟`)) return;
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE || "/api"}/catalog/admin/products/${p.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "حذف محصول ناموفق بود");
      }
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  const inputCls =
    "h-9 w-full min-w-0 rounded-lg border border-secondary bg-background px-3 py-1 font-body text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary sm:text-sm";
  const busy = uploadingCover || uploadingGallery || saving;
  const previewCategory = previewProduct
    ? cats.find((c) => c.id === previewProduct.mainCategoryId)
    : undefined;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-black text-foreground">کاتالوگ محصولات</h1>
          <p
            className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 py-0.5 font-body text-[11px] text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            {loading ? "در حال بارگذاری…" : `${rows.length.toLocaleString("fa-IR")} محصول ثبت‌شده`}
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn-gold shrink-0">
          <Plus className="h-4 w-4" aria-hidden="true" /> افزودن محصول جدید
        </button>
      </div>

      {error && !editing && <p className="mb-4 text-xs text-destructive">{error}</p>}
      {loadError && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
          <p className="text-xs text-destructive">{loadError}</p>
          <button type="button" onClick={load} className="btn-ghost-gold px-2.5 py-1 text-[11px]">
            تلاش دوباره
          </button>
        </div>
      )}

      <div className="hidden overflow-hidden rounded-2xl border border-secondary/60 bg-card md:block">
        <div className="max-h-[calc(100dvh-13rem)] overflow-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-secondary/60">
                <th className="sticky top-0 z-10 bg-card px-3 py-2 text-right font-body text-[11px] font-bold text-muted-foreground">تصویر</th>
                <th className="sticky top-0 z-10 bg-card px-3 py-2 text-right font-body text-[11px] font-bold text-muted-foreground">نام</th>
                                <th className="sticky top-0 z-10 bg-card px-3 py-2 text-left font-body text-[11px] font-bold text-muted-foreground">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <>
                  <tr>
                    <td colSpan={3} className="px-3 pb-0.5 pt-3" role="status">
                      <span className="sr-only">در حال بارگذاری محصولات…</span>
                    </td>
                  </tr>
                  {[0, 1, 2, 3].map((row) => (
                    <tr key={row} aria-hidden="true" className="border-b border-secondary/40 last:border-0">
                      <td className="px-3 py-1.5">
                        <div className="h-7 w-7 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" style={{ animationDelay: `${row * 90}ms` }} />
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="h-3.5 w-2/5 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none" />
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-7 w-7 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                          <div className="h-7 w-7 animate-pulse rounded-lg bg-secondary/50 motion-reduce:animate-none" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-10 text-center text-xs text-muted-foreground">
                    محصولی نیست.
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const img = p.media?.main?.image?.url;
                  return (
                    <tr
                      key={String(p.id)}
                      tabIndex={0}
                      onClick={() => setPreviewProduct(p)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setPreviewProduct(p);
                        }
                      }}
                      className="cursor-pointer border-b border-secondary/40 last:border-0 hover:bg-background/40"
                    >
                      <td className="px-3 py-1.5">
                        {img ? (
                          <OptimizedImage src={String(img)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg object-cover" />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-1.5 font-display text-xs font-bold">{String(p.name)}</td>
                                            <td className="px-3 py-1.5">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(p);
                            }}
                            aria-label="ویرایش محصول"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void remove(p);
                            }}
                            aria-label="حذف محصول"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 md:hidden" aria-label="فهرست محصولات">
        {!loading && rows.length === 0 && (
          <div className="col-span-full rounded-2xl border border-secondary/60 bg-card px-4 py-10 text-center text-sm text-muted-foreground sm:col-span-2">
            محصولی نیست.
          </div>
        )}
        {loading && (
          <div className="col-span-full space-y-3 sm:col-span-2" role="status">
            <span className="sr-only">در حال بارگذاری محصولات…</span>
            {[0, 1, 2].map((row) => (
              <div key={row} aria-hidden="true" className="flex items-center gap-3 rounded-2xl border border-secondary/60 bg-card p-3">
                <div className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-secondary/50 motion-reduce:animate-none" style={{ animationDelay: `${row * 120}ms` }} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-1/2 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none" />
                  <div className="h-3 w-1/3 animate-pulse rounded-md bg-secondary/40 motion-reduce:animate-none" />
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && rows.map((product) => {
          const imageUrl = product.media?.main?.image?.url;
          const productName = String(product.name || "محصول بدون نام");
          return (
            <article
              key={String(product.id)}
              tabIndex={0}
              onClick={() => setPreviewProduct(product)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setPreviewProduct(product);
                }
              }}
              className="flex min-w-0 cursor-pointer items-center gap-3 rounded-2xl border border-secondary/60 bg-card p-3 active:border-primary/60"
            >
              {imageUrl ? (
                <OptimizedImage src={String(imageUrl)} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-secondary/40 text-xs text-muted-foreground">بی‌تصویر</div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-display text-sm font-bold text-foreground">{productName}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={(e) => { e.stopPropagation(); openEdit(product); }} aria-label={`ویرایش ${productName}`} className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-secondary/70 px-2.5 text-xs text-muted-foreground hover:border-primary hover:text-primary">
                    <Pencil className="h-4 w-4" /> <span>ویرایش</span>
                  </button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); void remove(product); }} aria-label={`حذف ${productName}`} className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-secondary/70 px-2.5 text-xs text-muted-foreground hover:border-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" /> <span>حذف</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {previewProduct ? (
        <RecordPreviewDialog
          open={Boolean(previewProduct)}
          onOpenChange={(open) => {
            if (!open) setPreviewProduct(null);
          }}
          title={previewProduct.name}
          imageUrl={previewProduct.media?.main?.image?.url || null}
          galleryUrls={extractGallery(previewProduct)}
          items={[
            ...(previewCategory ? [{ label: "دسته", value: previewCategory.name }] : []),
            ...(previewProduct.plainDescription
              ? [{ label: "توضیح", value: previewProduct.plainDescription, wide: true }]
              : []),
            { label: "وضعیت نمایش", value: previewProduct.visible === false ? "مخفی" : "نمایش در سایت" },
          ]}
          onEdit={() => {
            const product = previewProduct;
            setPreviewProduct(null);
            openEdit(product);
          }}
          onDelete={() => {
            const product = previewProduct;
            setPreviewProduct(null);
            void remove(product);
          }}
        />
      ) : null}

      {editing !== null && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-2 sm:p-4 lg:p-6"
          onClick={closeModal}
        >
          <form
            onSubmit={save}
            onClick={(e) => e.stopPropagation()}
            className="admin-shell mx-auto my-2 w-full max-w-4xl rounded-2xl border border-secondary/60 bg-card p-3 sm:my-4 sm:p-4"
            noValidate
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-black text-foreground">
                {editing?.id ? "ویرایش محصول" : "افزودن محصول"}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary"
                aria-label="بستن"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-2 sm:gap-y-2.5 xl:grid-cols-3">
              <div>
                <label htmlFor="product-name" className="mb-1 block font-body text-[11px] text-muted-foreground">
                  نام *
                </label>
                <input
                  id="product-name"
                  className={inputCls}
                  value={String(form.name)}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="product-category" className="mb-1 block font-body text-[11px] text-muted-foreground">
                  دسته
                </label>
                <select
                  id="product-category"
                  className={inputCls}
                  value={String(form.categoryId)}
                  onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                >
                  <option value="">—</option>
                  {cats.map((c) => (
                    <option key={String(c.id)} value={String(c.id)}>
                      {String(c.name)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="product-cover-file" className="mb-1 block font-body text-[11px] text-muted-foreground">
                  تصویر کاور
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
                    {form.image ? (
                                <OptimizedImage src={String(form.image)} alt="" fill className="object-cover" sizes="56px" />
                    ) : (
                      <Upload className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/5 px-3 py-1.5 font-body text-[11px] font-bold text-primary"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {uploadingCover ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploadingCover ? "آپلود…" : form.image ? "تعویض" : "انتخاب"}
                      <input
                        id="product-cover-file"
                        type="file"
                        accept={ACCEPT}
                        className="hidden"
                        disabled={uploadingCover}
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          e.target.value = "";
                          if (f) uploadCover(f);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setCoverPickerOpen(true)}
                      aria-label="انتخاب تصویر کاور از کتابخانه"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-secondary/60 bg-secondary/5 px-3 py-1.5 font-body text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary"
                      disabled={uploadingCover}
                    >
                      <LibImage className="h-3.5 w-3.5" />
                    </button>
                    <AdminAIImageAssistant
                      contextKey="admin:product:cover"
                      contextTitle="کاور محصول فروشگاه"
                      defaultPrompt={buildProductImagePrompt({ name: form.name, description: form.description })}
                      width={1024}
                      height={1024}
                      aspect="square"
                      disabled={saving || uploadingCover || uploadingGallery}
                      compact
                      onUse={(media) => setForm((current) => ({ ...current, image: media.url }))}
                    />
                    {form.image && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, image: "" }))}
                        className="rounded-lg border border-secondary/70 px-2.5 py-1.5 text-[11px] text-muted-foreground hover:border-destructive hover:text-destructive"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="col-span-2">
                <label htmlFor="product-gallery-file" className="mb-1 block font-body text-[11px] text-muted-foreground">
                  گالری (تا {GALLERY_MAX} تصویر)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(form.gallery || []).map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative h-12 w-12 overflow-hidden rounded-lg border border-secondary/60"
                    >
                      <OptimizedImage src={String(url)} alt="" fill className="object-cover" sizes="56px" />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            gallery: (f.gallery || []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="absolute start-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white opacity-100 shadow-sm"
                        aria-label="حذف"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {(form.gallery || []).length < GALLERY_MAX && (
                    <div className="flex gap-1">
                      <label
                        className="flex h-12 w-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-primary/40 bg-primary/5 text-primary"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {uploadingGallery ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <Upload className="h-4 w-4" />
                            <span className="text-[10px] font-bold">افزودن</span>
                          </>
                        )}
                        <input
                          id="product-gallery-file"
                          type="file"
                          accept={ACCEPT}
                          multiple
                          className="hidden"
                          disabled={uploadingGallery}
                          onChange={(e) => {
                            const list = e.target.files ? Array.from(e.target.files) : [];
                            e.target.value = "";
                            if (list.length) uploadGalleryFiles(list);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setGalleryPickerOpen(true)}
                        className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-secondary/60 bg-secondary/5 text-primary"
                        disabled={uploadingGallery}
                      >
                        <LibImage className="h-4 w-4" />
                        <span className="text-xs font-bold">کتابخانه</span>
                      </button>
                      <AdminAIImageAssistant
                        contextKey="admin:product:gallery"
                        contextTitle="گالری محصول فروشگاه"
                        defaultPrompt={buildProductImagePrompt({ name: form.name, description: form.description, gallery: true })}
                        width={1024}
                        height={1024}
                        aspect="square"
                        disabled={saving || uploadingCover || uploadingGallery || (form.gallery || []).length >= GALLERY_MAX}
                        compact
                        onUse={(media) => setForm((current) => ({
                          ...current,
                          gallery: [...(Array.isArray(current.gallery) ? current.gallery : []), media.url].slice(0, GALLERY_MAX),
                        }))}
                      />
                    </div>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(form.gallery || []).length}/{GALLERY_MAX} — JPG/PNG/WebP — در صفحه محصول زیر تصویر اصلی
                </p>
              </div>
              <div className="col-span-2">
                <label htmlFor="product-collections" className="mb-1 block font-body text-[11px] text-muted-foreground">
                  مجموعه‌ها
                </label>
                <div className="flex flex-wrap gap-2">
                  {(form.collectionIds || []).map((cid: string, i: number) => {
                    const col = collections.find((c) => c.id === cid);
                    return (
                      <div key={`${cid}-${i}`} className="inline-flex items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/5 px-3 py-1.5">
                        <span className="font-body text-xs text-primary">{col?.title || cid}</span>
                        <button
                          type="button"
                          aria-label="حذف مجموعه از محصول"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              collectionIds: (f.collectionIds || []).filter((id: string) => id !== cid),
                            }))
                          }
                          className="flex h-4 w-4 items-center justify-center text-primary hover:bg-primary/20 rounded"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <select
                  id="product-collections"
                  value=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    setForm((f) => {
                      const current = Array.isArray(f.collectionIds) ? f.collectionIds : [];
                      if (current.includes(val)) return f;
                      return { ...f, collectionIds: [...current, val] };
                    });
                    e.target.value = "";
                  }}
                  className={inputCls}
                >
                  <option value="" disabled>
                    جستجو و انتخاب مجموعه…
                  </option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="product-description" className="mb-1 block font-body text-[11px] text-muted-foreground">
                  توضیح
                </label>
                <textarea
                  id="product-description"
                  className={`${inputCls} resize-none`}
                  rows={2}
                  value={String(form.description)}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="col-span-2 flex gap-4">
                <label htmlFor="product-visible" className="flex items-center gap-2 text-xs">
                  <input
                    id="product-visible"
                    type="checkbox"
                    checked={Boolean(form.visible)}
                    onChange={(e) => setForm((f) => ({ ...f, visible: e.target.checked }))}
                    className="h-4 w-4"
                    style={{ accentColor: "hsl(var(--primary))" }}
                  />
                  نمایش در کاتالوگ
                </label>
              </div>
              {error && <p className="col-span-2 text-xs text-destructive">{error}</p>}
              {hint && <p className="col-span-2 text-xs text-muted-foreground">{hint}</p>}
              <div className="col-span-2 mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:gap-3">
                <button type="button" onClick={closeModal} className="btn-ghost-gold min-h-9 flex-1 px-4 py-1.5 text-xs">
                  انصراف
                </button>
                <button type="submit" disabled={busy} className="btn-gold min-h-9 flex-1 px-4 py-1.5 text-xs">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {editing?.id ? "ذخیره تغییرات" : "ثبت"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <MediaPicker
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        mode="single"
        onSelect={(selected) => {
          const media = Array.isArray(selected) ? selected[0] : selected;
          if (media) setForm((f) => ({ ...f, image: media.url }));
        }}
        title="انتخاب تصویر کاور از کتابخانه"
        aiContext={{ key: "admin:product:cover", title: "کاور محصول فروشگاه", defaultPrompt: buildProductImagePrompt({ name: form.name, description: form.description }), aspect: "square" }}
      />

      <MediaPicker
        open={galleryPickerOpen}
        onOpenChange={setGalleryPickerOpen}
        mode="multi"
        max={GALLERY_MAX}
        onSelect={(selected) => {
          const mediaList = Array.isArray(selected) ? selected : [selected];
          setForm((f) => {
            const cur = Array.isArray(f.gallery) ? f.gallery : [];
            const next = [...cur, ...mediaList.map((m) => m.url)].slice(0, GALLERY_MAX);
            return { ...f, gallery: next };
          });
        }}
        title="انتخاب تصاویر گالری از کتابخانه"
        aiContext={{ key: "admin:product:gallery", title: "گالری محصول فروشگاه", defaultPrompt: buildProductImagePrompt({ name: form.name, description: form.description, gallery: true }), aspect: "square" }}
      />
    </div>
  );
}
