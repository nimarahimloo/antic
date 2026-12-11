"use client";

import { useEffect, useState, useCallback, useId, useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { api } from "@/api";
import { request } from "@/api/core";
import { Plus, RefreshCw, Search, X, Loader2, Upload, Sparkles, Image as ImageIcon } from "lucide-react";
import { compressImage } from "@/lib/compressImage";
import { analyzeFabric } from "@/components/catalog/photo/fabricAnalyzer";
import { adminToast } from "@/lib/adminToast";
import { apiErrorMessage } from "@/lib/apiError";
import { OptimizedImage, ThumbnailImage } from "@/components/ui/image";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import CategoryTreeSelector from "@/components/admin/CategoryTreeSelector";
import { AdminAIImageAssistant } from "@/components/admin/AdminAIImageAssistant";
import { buildEntityImagePrompt } from "@/lib/adminImagePrompts";
import { AdminEntityRecordList, type ColumnConfig } from "@/components/admin/AdminEntityRecordList";
import { RecordPreviewDialog, type PreviewItem } from "@/components/admin/RecordPreviewDialog";

const inputCls =
  "h-9 w-full min-w-0 rounded-lg border border-secondary bg-background px-3 py-1 font-body text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary sm:text-sm";
const labelCls = "mb-1 block font-body text-[11px] text-muted-foreground";
const WIDE_TYPES = ["textarea", "list", "sublist", "image", "gallery", "multiselect", "tree"];
const GALLERY_MAX = 20;

function faNumber(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString("fa-IR") : "۰";
}

function formatPreviewValue(
  value: unknown,
  labels?: Map<string, string>,
): string | null {
  if (value == null) return null;
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    if (!value.trim()) return null;
    return labels?.get(value) || value;
  }
  if (Array.isArray(value)) {
    if (!value.length) return null;
    const parts = value
      .map((v) => {
        if (v == null) return "";
        if (typeof v === "object") {
          const o = v as Record<string, unknown>;
          const s = o.name || o.title || o.slug || o.url;
          return s ? String(s) : "";
        }
        return labels?.get(String(v)) || String(v);
      })
      .filter(Boolean);
    return parts.length ? parts.join("، ") : null;
  }
  return null;
}

function buildRecordPreview(
  record: Record<string, unknown>,
  columns: ColumnConfig[],
  fields: FieldConfig[],
  optionMap: Record<string, Array<{ value: string; label: string }>> = {},
): { title: string; imageUrl: string | null; galleryUrls: string[]; items: PreviewItem[] } {
  const titleKey = ["name", "title", "code", "slug"].find((key) => record[key] != null);
  const titleValue = String(record.name || record.title || record.code || record.slug || "رکورد");
  const imageColumn = columns.find((c) => /image|cover/i.test(c.key));
  const items: PreviewItem[] = [];
  const seen = new Set<string>();
  for (const column of columns) {
    if (column.key === titleKey || column === imageColumn) continue;
    seen.add(column.key);
    const raw = record[column.key];
    if (column.render) {
      const node: ReactNode = column.render(raw, record);
      if (node != null && node !== "") {
        items.push({ label: column.label, value: node, wide: typeof node === "string" && node.length > 40 });
      }
    } else {
      const text = formatPreviewValue(raw);
      if (text) items.push({ label: column.label, value: text, wide: text.length > 40 });
    }
  }
  for (const field of fields) {
    if (seen.has(field.key) || field.key === titleKey) continue;
    if (field.type === "image" || field.type === "gallery") continue;
    const choices = optionMap[field.key] || field.options || [];
    const labels = choices.length
      ? new Map(choices.map((choice) => [String(choice.value), choice.label]))
      : undefined;
    const text = formatPreviewValue(record[field.key], labels);
    if (text) items.push({ label: field.label, value: text, wide: text.length > 40 });
  }
  const imageField = fields.find((f) => f.type === "image");
  const imageRaw = imageColumn ? record[imageColumn.key] : imageField ? record[imageField.key] : undefined;
  const imageUrl = typeof imageRaw === "string" && imageRaw.trim() ? imageRaw : null;
  const galleryField = fields.find((f) => f.type === "gallery");
  const galleryRaw = galleryField ? record[galleryField.key] : undefined;
  const galleryUrls = Array.isArray(galleryRaw)
    ? galleryRaw.filter((u): u is string => typeof u === "string" && Boolean(u))
    : [];
  return { title: titleValue, imageUrl, galleryUrls, items };
}

function parseEntityListResponse(response: unknown): Record<string, unknown>[] | null {
  const rows = Array.isArray(response)
    ? response
    : response &&
        typeof response === "object" &&
        "items" in response &&
        Array.isArray((response as { items: unknown[] }).items)
      ? (response as { items: unknown[] }).items
      : null;
  if (!rows || rows.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
    return null;
  }
  return rows as Record<string, unknown>[];
}

interface FieldConfig {
  key: string;
  label: string;
  required?: boolean;
  type?: "text" | "number" | "select" | "textarea" | "boolean" | "image" | "gallery" | "list" | "sublist" | "multiselect" | "tree" | string;
  placeholder?: string;
  default?: unknown;
  getOptions?: (form: Record<string, unknown>, options: Record<string, unknown>) => Array<{ value: string; label: string }>;
  /** Static choices for select/multiselect fields. */
  options?: Array<{ value: string; label: string }>;
  // For tree type: compute initial value from the record being edited
  getInitialValue?: (record: Record<string, unknown>) => unknown;
  clearFields?: string[];
  // For multiselect: fetch options from an API endpoint
  optionsApi?: string;
  // Display field for selected items
  optionLabel?: string;
  optionValue?: string;
  // For tree type: pre-computed hierarchical options { value, label, parentSlug?, level? }
  treeOptions?: Array<{ value: string; label: string; parentSlug?: string | null; level?: number }>;
  // For tree type: slug of the category being edited (excluded from selection to prevent cycles)
  excludeSlug?: string | null;
  // For tree type: descendant slugs of the category being edited (cycle prevention)
  descendantSlugs?: Set<string>;
}

export interface AdminEntityPageFilter {
  key: string;
  label: string;
  options: Array<{ value: string; label: string }>;
}

interface AdminEntityPageProps {
  title: string;
  /** CTA label for creating a record (defaults to «افزودن مورد جدید»). */
  addLabel?: string;
  searchPlaceholder?: string;
  entity: string;
  fields: FieldConfig[];
  columns: ColumnConfig[];
  options?: Record<string, Array<{ value: string; label: string }>>;
  // For tree fields: map of categoryId → descendant slugs (cycle prevention)
  descendantSlugs?: Record<string, Set<string>>;
  sortBy?: string;
  autoAnalyzeFabric?: boolean;
  /** Fetch pages and apply search/filters in the database instead of loading 500 rows. */
  serverPagination?: boolean;
  pageSize?: number;
  filters?: AdminEntityPageFilter[];
}

export default function AdminEntityPage({
  title,
  addLabel,
  searchPlaceholder,
  entity,
  fields,
  columns,
  options = {},
  descendantSlugs = {},
  sortBy = "-created_date",
  autoAnalyzeFabric = false,
  serverPagination = false,
  pageSize = 50,
  filters = [],
}: AdminEntityPageProps) {
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [serverPage, setServerPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [filterValues, setFilterValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(filters.map((filter) => [filter.key, ""])),
  );
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [previewRecord, setPreviewRecord] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<"single" | "multi">("single");
  const [pickerFieldKey, setPickerFieldKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [tableError, setTableError] = useState("");
  const [hint, setHint] = useState("");
  const idPrefix = useId();
  const dialogTitleRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  // Confirmation dialog for delete operations
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  const load = useCallback((silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setTableError("");
    const listParams = new URLSearchParams({ sort_by: String(sortBy) });
    if (serverPagination) {
      listParams.set("limit", String(pageSize));
      listParams.set("skip", String(serverPage * pageSize));
      if (debouncedSearch) listParams.set("search", debouncedSearch);
      for (const [key, value] of Object.entries(filterValues)) {
        if (value) listParams.set(key, value);
      }
    } else {
      listParams.set("limit", "500");
    }

    const countParams = new URLSearchParams();
    if (serverPagination) {
      if (debouncedSearch) countParams.set("search", debouncedSearch);
      for (const [key, value] of Object.entries(filterValues)) {
        if (value) countParams.set(key, value);
      }
    }

    const listRequest = request<unknown>(`/entities/${encodeURIComponent(entity)}?${listParams}`);
    const countRequest = serverPagination
      ? request<unknown>(`/entities/${encodeURIComponent(entity)}/count?${countParams}`)
      : Promise.resolve(null);

    Promise.all([listRequest, countRequest])
      .then(([response, countResponse]) => {
        const rows = parseEntityListResponse(response);
        if (!rows) throw new Error("پاسخ فهرست معتبر نیست؛ برای جلوگیری از ثبت تکراری، دوباره تلاش کنید.");
        setRecords(rows);
        if (serverPagination) {
          const count =
            typeof countResponse === "number"
              ? countResponse
              : Number((countResponse as { count?: unknown } | null)?.count) || 0;
          setTotal(count);
        } else {
          setTotal(rows.length);
        }
      })
      .catch((err) => {
        setRecords([]);
        setTotal(0);
        setTableError(apiErrorMessage(err));
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [entity, sortBy, serverPagination, pageSize, serverPage, debouncedSearch, filterValues]);

  useEffect(() => {
    if (!serverPagination) return;
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, serverPagination]);

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, [load]);

  function openNew() {
    const initial: Record<string, unknown> = {};
    fields.forEach((f) => {
      if (f.type === "boolean") initial[f.key] = f.default !== undefined ? !!f.default : false;
      else if (f.type === "gallery") initial[f.key] = [];
      else initial[f.key] = "";
    });
    setError("");
    setFieldErrors({});
    setHint("");
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setForm(initial);
    setEditing({} as Record<string, unknown>);
  }

  function openEdit(record: Record<string, unknown>) {
    const initial: Record<string, unknown> = {};
    fields.forEach((f) => {
      const v = record[f.key];
      if (f.getInitialValue) {
        initial[f.key] = f.getInitialValue(record);
      } else if (f.type === "boolean") {
        initial[f.key] = !!v;
      } else if (f.type === "gallery") {
        if (Array.isArray(v)) initial[f.key] = v.slice(0, GALLERY_MAX);
        else if (typeof v === "string" && v.trim()) {
          try {
            const parsed = JSON.parse(v);
            initial[f.key] = (Array.isArray(parsed) ? parsed : []).slice(0, GALLERY_MAX);
          } catch {
            initial[f.key] = v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, GALLERY_MAX);
          }
        } else initial[f.key] = [];
      } else if (f.type === "multiselect") {
        initial[f.key] = Array.isArray(v) ? v : [];
      } else if (f.type === "list") initial[f.key] = Array.isArray(v) ? v.join(", ") : "";
      else if (f.type === "sublist")
        initial[f.key] = (Array.isArray(v) ? v : [])
          .map((s) => (s.slug && s.slug !== s.name ? `${s.name}:${s.slug}` : s.name))
          .join(", ");
      else initial[f.key] = v ?? "";
    });
    setError("");
    setFieldErrors({});
    setHint("");
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setForm(initial);
    setEditing(record);
  }

  function closeModal() {
    setEditing(null);
    setError("");
    setFieldErrors({});
    setHint("");
    setUploadingField(null);
  }

  function renderFieldInput(
    f: FieldConfig,
    fieldId: string,
    labelId: string,
    fieldErrorId: string,
    fieldError?: string,
  ) {
    const fieldOptions = typeof f.getOptions === "function" ? f.getOptions(form, options) : options[f.key] || [];
    const fieldAccessibility = {
      "aria-labelledby": labelId,
      "aria-required": f.required || undefined,
      "aria-invalid": fieldError ? true : undefined,
      "aria-describedby": fieldError ? fieldErrorId : undefined,
    };

    if (f.type === "select") {
      return (
        <select
          id={fieldId}
          value={String(form[f.key] ?? "")}
          onChange={(e) => {
            const val = e.target.value;
            setForm((s) => {
              const next = { ...s, [f.key]: val };
              if (f.clearFields?.length) for (const k of f.clearFields) next[k] = "";
              return next;
            });
          }}
          className={inputCls}
          required={f.required}
          {...fieldAccessibility}
        >
          <option value="">انتخاب کنید…</option>
          {fieldOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "tree") {
      const editingSlug = editing?.slug ? String(editing.slug) : null;
      const exclude = f.excludeSlug ?? editingSlug ?? null;
      const descendants =
        f.descendantSlugs ||
        (editing?.id ? descendantSlugs[String(editing.id)] : undefined) ||
        new Set<string>();
      return (
        <div
          id={fieldId}
          className="w-full"
          role="group"
          aria-labelledby={labelId}
          aria-describedby={fieldError ? fieldErrorId : undefined}
        >
          <CategoryTreeSelector
            value={String(form[f.key] ?? "")}
            onChange={(v) =>
              setForm((s) => ({ ...s, [f.key]: v }))
            }
            options={f.treeOptions || []}
            excludeSlug={exclude}
            descendantSlugs={descendants}
            placeholder={f.placeholder || "انتخاب دسته والد…"}
            className="w-full"
          />
        </div>
      );
    }
    if (f.type === "textarea") {
      return (
        <textarea
          id={fieldId}
          rows={2}
          value={String(form[f.key] ?? "")}
          onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
          placeholder={f.placeholder}
          className={`${inputCls} resize-none`}
          required={f.required}
          {...fieldAccessibility}
        />
      );
    }
    if (f.type === "boolean") {
      return (
        <label id={labelId} htmlFor={fieldId} className="flex cursor-pointer items-center gap-2.5 py-1">
          <input
            id={fieldId}
            type="checkbox"
            checked={!!form[f.key]}
            onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.checked }))}
            className="h-4 w-4"
            style={{ accentColor: "hsl(var(--primary))" }}
            {...fieldAccessibility}
          />
          <span className="font-body text-xs text-foreground">
            {f.placeholder ? `${f.label}: ${f.placeholder}` : f.label}
            {f.required && <span className="sr-only"> (اجباری)</span>}
          </span>
        </label>
      );
    }
    if (f.type === "image") {
      return (
        <div
          id={fieldId}
          className="flex items-center gap-2.5"
          role="group"
          aria-labelledby={labelId}
          aria-describedby={fieldError ? fieldErrorId : undefined}
        >
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-secondary/60 bg-background">
            {form[f.key] ? (
              <OptimizedImage src={String(form[f.key])} alt="" fill className="object-cover" sizes="48px" />
            ) : (
              <Upload className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex flex-wrap gap-1.5">
              <label
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-primary/50 bg-primary/5 px-3 py-1.5 font-body text-[11px] font-bold text-primary"
              >
                {uploadingField === f.key || (f.key === "image" && analyzing) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploadingField === f.key
                  ? "آپلود…"
                  : analyzing && f.key === "image"
                  ? "تحلیل…"
                  : form[f.key]
                  ? "تعویض"
                  : "انتخاب تصویر"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  disabled={uploadingField === f.key || analyzing}
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = "";
                    if (file) uploadImage(f.key, file);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setPickerFieldKey(f.key);
                  setPickerMode("single");
                  setPickerOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-secondary/60 bg-secondary/5 px-3 py-1.5 font-body text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary"
                disabled={uploadingField === f.key || analyzing}
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" /> کتابخانه
              </button>
              <AdminAIImageAssistant
                contextKey={`entity:${entity}:${f.key}`}
                contextTitle={`${title} · ${f.label}`}
                defaultPrompt={buildEntityImagePrompt({ entity, title, fieldLabel: f.label, fieldKey: f.key, record: form })}
                width={1024}
                height={entity === "Project" || entity === "CurtainCategory" ? 768 : 1024}
                aspect={entity === "Project" || entity === "CurtainCategory" ? "landscape" : "square"}
                disabled={saving || Boolean(uploadingField) || analyzing}
                compact
                onUse={async (media) => {
                  setForm((current) => ({ ...current, [f.key]: media.url }));
                  setFieldErrors((current) => {
                    const next = { ...current };
                    delete next[f.key];
                    return next;
                  });
                  if (f.key === "image" && autoAnalyzeFabric) await applyFabricAnalysis(media.url);
                }}
              />
              {form[f.key] != null && String(form[f.key]).trim() !== "" && (
                <button
                  type="button"
                  onClick={() => setForm((s) => ({ ...s, [f.key]: "" }))}
                  className="rounded-lg border border-secondary/70 px-2.5 py-1.5 text-[11px] text-muted-foreground hover:border-destructive hover:text-destructive"
                >
                  حذف
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    if (f.type === "gallery") {
      return (
        <div
          id={fieldId}
          className="space-y-2"
          role="group"
          aria-labelledby={labelId}
          aria-describedby={fieldError ? fieldErrorId : undefined}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <label
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-primary/50 bg-primary/5 px-3 py-1.5 font-body text-[11px] font-bold text-primary"
            >
              {uploadingField === f.key ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploadingField === f.key ? "آپلود…" : "افزودن تصاویر"}
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={uploadingField === f.key}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (files.length) uploadGallery(f.key, files);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setPickerFieldKey(f.key);
                  setPickerMode("multi");
                  setPickerOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-secondary/60 bg-secondary/5 px-3 py-1.5 font-body text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary"
                disabled={uploadingField === f.key}
                >
                <ImageIcon className="h-4 w-4" aria-hidden="true" /> کتابخانه
              </button>
              <AdminAIImageAssistant
                contextKey={`entity:${entity}:${f.key}`}
                contextTitle={`${title} · ${f.label}`}
                defaultPrompt={buildEntityImagePrompt({ entity, title, fieldLabel: f.label, fieldKey: f.key, record: form })}
                width={1024}
                height={768}
                aspect="landscape"
                disabled={saving || Boolean(uploadingField) || analyzing || (Array.isArray(form[f.key]) && (form[f.key] as unknown[]).length >= GALLERY_MAX)}
                compact
                onUse={(media) => {
                  setForm((current) => {
                    const images = Array.isArray(current[f.key]) ? current[f.key] as unknown[] : [];
                    if (images.length >= GALLERY_MAX) return current;
                    return { ...current, [f.key]: [...images, media.url] };
                  });
                }}
              />
            </div>
          <div className="flex flex-wrap gap-1.5">
            {(Array.isArray(form[f.key]) ? (form[f.key] as unknown[]) : []).map((url, i) => (
              <div key={i} className="group relative h-11 w-11 overflow-hidden rounded-md border border-secondary/60">
                <ThumbnailImage src={String(url)} alt="" size={44} className="object-cover" />
                <button
                  type="button"
                  aria-label={`حذف تصویر ${i + 1}`}
                  className="absolute inset-0 bg-black/50 text-xs text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                  onClick={() =>
                    setForm((s) => ({
                      ...s,
                      [f.key]: ((s[f.key] as unknown[]) || []).filter((_: unknown, j: number) => j !== i),
                    }))
                  }
                >
                  حذف
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (f.type === "multiselect") {
      return (
        <div
          className="space-y-2"
          role="group"
          aria-labelledby={labelId}
          aria-describedby={fieldError ? fieldErrorId : undefined}
        >
          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pe-0.5">
            {(Array.isArray(form[f.key]) ? (form[f.key] as unknown[]) : []).map((val, i) => {
              const opt = fieldOptions.find((o) => o.value === String(val));
              return (
                <div key={`${val}-${i}`} className="inline-flex items-center gap-1 rounded-md border border-primary/50 bg-primary/5 px-2 py-1">
                  <span className="font-body text-[11px] text-primary">{opt?.label || String(val)}</span>
                  <button
                    type="button"
                    aria-label={`حذف ${opt?.label || String(val)}`}
                    onClick={() =>
                      setForm((s) => ({
                        ...s,
                        [f.key]: ((s[f.key] as unknown[]) || []).filter((v: unknown) => String(v) !== String(val)),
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
            id={fieldId}
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              setForm((s) => {
                const current = Array.isArray(s[f.key]) ? (s[f.key] as unknown[]) : [];
                if (current.some((v) => String(v) === val)) return s;
                return { ...s, [f.key]: [...current, val] };
              });
              e.target.value = "";
            }}
            className={inputCls}
            required={f.required && !(Array.isArray(form[f.key]) && (form[f.key] as unknown[]).length > 0)}
            {...fieldAccessibility}
          >
            <option value="" disabled>
              جستجو و انتخاب مجموعه…
            </option>
            {fieldOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    }
    if (f.type === "list" || f.type === "sublist") {
      return (
        <input
          id={fieldId}
          type="text"
          value={String(form[f.key] ?? "")}
          onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
          placeholder={f.placeholder || "با ویرگول جدا کنید"}
          className={inputCls}
          required={f.required}
          {...fieldAccessibility}
        />
      );
    }
    return (
      <input
        id={fieldId}
        type={f.type === "number" ? "number" : "text"}
        value={String(form[f.key] ?? "")}
        onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
        placeholder={f.placeholder}
        className={inputCls}
        required={f.required}
        {...fieldAccessibility}
      />
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const missing = fields.filter((f) => {
      if (!f.required) return false;
      if (f.type === "multiselect") return !(Array.isArray(form[f.key]) && (form[f.key] as unknown[]).some(Boolean));
      if (f.type === "gallery") return !(Array.isArray(form[f.key]) && (form[f.key] as unknown[]).length);
      return !String(form[f.key] ?? "").trim();
    });
    if (missing.length) {
      const collectionRequired = missing.some((field) => field.key === "collectionIds");
      const collectionMessage = "انتخاب حداقل یک مجموعه برای این مورد الزامی است.";
      setFieldErrors(Object.fromEntries(missing.map((field) => [
        field.key,
        field.key === "collectionIds" ? collectionMessage : "تکمیل این فیلد الزامی است.",
      ])));
      setError(collectionRequired ? collectionMessage : "لطفاً فیلدهای الزامی را تکمیل کنید.");
      return;
    }
    setFieldErrors({});
    const payload: Record<string, unknown> = {};
    fields.forEach((f) => {
      const v = form[f.key] as unknown;
      if (f.type === "gallery") {
        payload[f.key] = (Array.isArray(v) ? v : []).filter(Boolean).slice(0, GALLERY_MAX);
      } else if (f.type === "multiselect") {
        payload[f.key] = Array.isArray(v) ? v.filter(Boolean) : [];
      } else if (f.type === "list") {
        payload[f.key] = String(v || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (f.type === "sublist") {
        payload[f.key] = String(v || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((item) => {
            const [name, slug] = item.split(":").map((p) => p.trim());
            return slug
              ? { name, slug }
              : { name: item, slug: item.replace(/\s+/g, "-").toLowerCase() };
          });
      } else if (f.type === "number") {
        payload[f.key] = v === "" ? undefined : Number(v);
      } else if (f.type === "boolean") {
        payload[f.key] = !!v;
      } else {
        payload[f.key] = String(v ?? "").trim() === "" ? undefined : v;
      }
    });
    if (payload.code && !payload.name) payload.name = payload.code;

    const isEdit = Boolean(editing?.id);

    setSaving(true);
    setError("");
    try {
      const entitiesApi = api.entities[entity as keyof typeof api.entities];
      if (isEdit && editing) await entitiesApi.update(String(editing.id), payload);
      else await entitiesApi.create(payload);
      const detail = String(payload.name || payload.title || payload.code || payload.slug || "");
      adminToast(isEdit ? "update" : "create", title, detail);
      closeModal();
      load(true);
    } catch (err) {
      const msg = apiErrorMessage(err);
      setError(msg);
      adminToast("error", title, msg);
    } finally {
      setSaving(false);
    }
  }

  async function remove(record: Record<string, unknown>) {
    const label = String(
      record.name || record.title || record.code || record.slug || record[columns[0]?.key] || "این مورد",
    );
    const confirmed = await confirm({
      title: `حذف ${title}`,
      description: `آیا مطمئن هستید که می‌خواهید «${label}» حذف شود؟ این عمل بازگشت‌پذیر نیست.`,
      confirmLabel: "حذف",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      const entitiesApi = api.entities[entity as keyof typeof api.entities];
      await entitiesApi.delete(String(record.id));
      adminToast("delete", title, label);
      load(true);
    } catch (err) {
      const msg = apiErrorMessage(err);
      setTableError(msg);
      adminToast("error", title, msg);
    }
  }

  async function applyFabricAnalysis(url: string) {
    if (!autoAnalyzeFabric || !url) return;
    setAnalyzing(true);
    try {
      const a = await analyzeFabric(url);
      if (!a) {
        setHint("تحلیل تصویر ممکن نشد؛ فیلدها را دستی پر کنید.");
        return;
      }
      setForm((f) => {
        const next = { ...f };
        if (a.material && !String(next.material || "").trim()) next.material = a.material;
        if (a.fabric && !String(next.fabric || "").trim()) next.fabric = a.fabric;
        if (a.texture && !String(next.texture || "").trim()) next.texture = a.texture;
        if (a.color && !String(next.color || "").trim()) next.color = a.color;
        if (a.colorHex && !a.isPatterned && !String(next.color_code || "").trim()) next.color_code = a.colorHex;
        if (a.isPatterned) next.color_code = "";
        if (next.code && !String(next.name || "").trim()) next.name = next.code;
        return next;
      });
      setHint(
        a.isPatterned
          ? `تشخیص: ${a.fabric} · ${a.texture} · ${a.color}`
          : `تشخیص: ${a.fabric} · ${a.texture} · ${a.color}${a.colorHex ? ` (${a.colorHex})` : ""}`
      );
    } catch (err) {
      setHint("تحلیل تصویر ناموفق بود: " + apiErrorMessage(err));
    } finally {
      setAnalyzing(false);
    }
  }

  async function uploadImage(fieldKey: string, file: File) {
    if (!file) return;
    setUploadingField(fieldKey);
    setError("");
    setHint("");
    try {
      const compressed = await compressImage(file);
      const media = await api.media.upload(compressed);
      const url = media.url;
      if (!url) throw new Error("آپلود پاسخ معتبری نداد");
      setForm((f) => ({ ...f, [fieldKey]: url }));
      if (fieldKey === "image" && autoAnalyzeFabric) await applyFabricAnalysis(url);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setUploadingField(null);
    }
  }

  async function uploadGallery(fieldKey: string, filesInput: File[] | FileList) {
    const files = Array.isArray(filesInput)
      ? filesInput.filter(Boolean)
      : Array.from(filesInput || []).filter(Boolean);
    if (!files.length) {
      setError("فایلی انتخاب نشد.");
      return;
    }
    setUploadingField(fieldKey);
    setError("");
    setHint("");
    try {
      const urls: string[] = [];
      for (const file of files) {
        const compressed = await compressImage(file);
        const media = await api.media.upload(compressed);
        const url = media.url;
        if (url) urls.push(url);
      }
      if (!urls.length) throw new Error("آپلود پاسخ معتبری نداد");
      setForm((f) => {
        const cur = Array.isArray(f[fieldKey]) ? f[fieldKey] : [];
        const next = [...cur, ...urls].slice(0, GALLERY_MAX);
        if (cur.length + urls.length > GALLERY_MAX) {
          setHint(`حداکثر ${GALLERY_MAX} تصویر؛ فقط ${next.length - cur.length} مورد اضافه شد.`);
        }
        return { ...f, [fieldKey]: next };
      });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setUploadingField(null);
    }
  }

  const filtered = serverPagination
    ? records
    : records.filter((r) => !search.trim() || JSON.stringify(r).includes(search.trim()));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const hasActiveFilter = Boolean(search.trim() || Object.values(filterValues).some(Boolean));
  const emptyMessage = hasActiveFilter
    ? "نتیجه‌ای پیدا نشد."
    : "هنوز موردی ثبت نشده است.";
  const previewData = previewRecord ? buildRecordPreview(previewRecord, columns, fields, options) : null;

  return (
    <Dialog.Root
      open={editing !== null}
      onOpenChange={(open) => {
        if (!open && !saving && !uploadingField) closeModal();
      }}
    >
    <div>
      <div className="mb-3 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="font-display text-xl font-black text-foreground">{title}</h1>
            <p
              className="shrink-0 font-body text-[11px] text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              {loading && !refreshing
                ? "در حال بارگذاری…"
                : `${faNumber(serverPagination ? total : records.length)} مورد`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => load(true)}
              disabled={loading}
              aria-label="بازنشانی فهرست"
              title="بازنشانی فهرست"
              className="ds-icon-btn disabled:opacity-50"
            >
              <RefreshCw
                className={loading || refreshing ? "h-4 w-4 animate-spin motion-reduce:animate-none" : "h-4 w-4"}
                aria-hidden="true"
              />
            </button>
            <button type="button" onClick={openNew} className="btn-gold shrink-0">
              <Plus className="h-4 w-4" aria-hidden="true" /> {addLabel || "افزودن مورد جدید"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
        <div className="relative w-full min-w-52 flex-1 sm:max-w-md">
          <Search
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={`جستجو در ${title}`}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (serverPagination) setServerPage(0);
            }}
            placeholder={searchPlaceholder || `جستجو در ${title}…`}
            className={`${inputCls} pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden`}
          />
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                if (serverPagination) setServerPage(0);
              }}
              aria-label="پاک کردن جستجو"
              className="absolute left-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {serverPagination && filters.length > 0 ? (
          <div className="flex flex-wrap items-end gap-2">
            {filters.map((filter) => (
              <label key={filter.key} className="w-40 shrink-0">
                <span className="mb-1 block font-body text-[11px] text-muted-foreground">
                  {filter.label}
                </span>
                <select
                  value={filterValues[filter.key] || ""}
                  onChange={(e) => {
                    setFilterValues((prev) => ({ ...prev, [filter.key]: e.target.value }));
                    setServerPage(0);
                  }}
                  className={inputCls}
                >
                  <option value="">همه</option>
                  {filter.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setFilterValues(Object.fromEntries(filters.map((filter) => [filter.key, ""])));
                  setServerPage(0);
                }}
                className="h-9 rounded-lg border border-secondary/70 px-2.5 font-body text-[11px] text-muted-foreground hover:border-destructive/60 hover:text-destructive"
              >
                پاک کردن فیلترها
              </button>
            ) : null}
          </div>
        ) : null}

        </div>
      </div>

      {tableError && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2" role="alert" aria-live="assertive">
          <p className="font-body text-xs text-destructive">{tableError}</p>
          <button type="button" onClick={() => load()} className="btn-ghost-gold px-2.5 py-1 text-[11px]" aria-label="تلاش دوباره برای بارگذاری">
            تلاش دوباره
          </button>
        </div>
      )}

      <AdminEntityRecordList
        title={title}
        columns={columns}
        records={records}
        filteredRecords={filtered}
        loading={loading}
        tableError={tableError}
        refreshing={refreshing}
        onAdd={total === 0 && !hasActiveFilter ? openNew : undefined}
        addLabel={addLabel}
        onEdit={openEdit}
        onDelete={remove}
        onPreview={setPreviewRecord}
        emptyMessage={emptyMessage}
      />

      {previewRecord && previewData ? (
        <RecordPreviewDialog
          open={Boolean(previewRecord)}
          onOpenChange={(open) => {
            if (!open) setPreviewRecord(null);
          }}
          title={previewData.title}
          imageUrl={previewData.imageUrl}
          galleryUrls={previewData.galleryUrls}
          items={previewData.items}
          onEdit={() => {
            const record = previewRecord;
            setPreviewRecord(null);
            openEdit(record);
          }}
          onDelete={() => {
            const record = previewRecord;
            setPreviewRecord(null);
            void remove(record);
          }}
        />
      ) : null}

      {serverPagination && total > pageSize ? (
        <nav
          className="mt-2.5 flex flex-wrap items-center justify-center gap-2"
          aria-label="صفحه‌بندی فهرست"
        >
          <button
            type="button"
            onClick={() => setServerPage((page) => Math.max(0, page - 1))}
            disabled={serverPage === 0 || loading}
            className="h-8 rounded-lg border border-secondary/70 px-3 font-body text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            قبلی
          </button>
          <span className="font-body text-xs text-muted-foreground">
            صفحهٔ {faNumber(serverPage + 1)} از {faNumber(pageCount)}
          </span>
          <button
            type="button"
            onClick={() => setServerPage((page) => Math.min(pageCount - 1, page + 1))}
            disabled={serverPage + 1 >= pageCount || loading}
            className="h-8 rounded-lg border border-secondary/70 px-3 font-body text-[11px] text-muted-foreground hover:border-primary/60 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            بعدی
          </button>
        </nav>
      ) : null}

      {editing !== null && (
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
          <Dialog.Content
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              dialogTitleRef.current?.focus();
            }}
            onCloseAutoFocus={(event) => {
              const returnFocus = returnFocusRef.current;
              if (returnFocus?.isConnected) {
                event.preventDefault();
                returnFocus.focus();
              }
            }}
            className="admin-shell fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-secondary/60 bg-card p-3 text-foreground outline-none sm:p-4"
          >
            <form onSubmit={submit} noValidate aria-describedby={error ? `${idPrefix}-form-error` : undefined}>
              <div className="mb-3 flex items-start justify-between gap-2">
                <Dialog.Title ref={dialogTitleRef} tabIndex={-1} className="min-w-0 break-words pt-1 font-display text-sm font-black text-foreground">
                  {editing?.id ? `ویرایش ${title}` : `افزودن ${title}`}
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  موارد دارای ستاره الزامی هستند.
                </Dialog.Description>
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving || Boolean(uploadingField)}
                  aria-label="بستن پنجرهٔ ویرایش"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:gap-x-3.5 sm:gap-y-2.5 xl:grid-cols-3">
                {fields.map((f) => {
                  const fieldId = `${idPrefix}-${f.key}`;
                  const labelId = `${fieldId}-label`;
                  const fieldErrorId = `${fieldId}-error`;
                  const fieldError = fieldErrors[f.key];
                  const isGroupedField = ["tree", "image", "gallery"].includes(f.type ?? "");
                  return (
                    <div key={f.key} className={WIDE_TYPES.includes(f.type ?? "") ? "col-span-2 xl:col-span-3" : ""}>
                      {f.type !== "boolean" && (
                        <label id={labelId} htmlFor={isGroupedField ? undefined : fieldId} className={labelCls}>
                          {f.label}
                          {f.required && <span className="text-primary" aria-hidden="true"> *</span>}
                          {f.required && <span className="sr-only"> (اجباری)</span>}
                        </label>
                      )}
                      {renderFieldInput(f, fieldId, labelId, fieldErrorId, fieldError)}
                      {fieldError && (
                        <p id={fieldErrorId} className="mt-1 font-body text-[11px] text-destructive" role="alert">
                          {fieldError}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {hint && (
                <p className="mt-3 flex items-center gap-2 font-body text-[11px] text-primary" role="status" aria-live="polite">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {hint}
                </p>
              )}
              {error && <p id={`${idPrefix}-form-error`} className="mt-2 font-body text-[11px] text-destructive" role="alert" aria-live="assertive">{error}</p>}

              <div className="mt-3 flex items-center justify-end gap-1.5 sm:gap-2">
                <button type="button" onClick={closeModal} disabled={saving || Boolean(uploadingField)} className="btn-ghost-gold min-h-9 px-4 py-1.5 text-xs">
                  انصراف
                </button>
                <button type="submit" disabled={saving} aria-busy={saving} className="btn-gold min-h-9 px-4 py-1.5 text-xs">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {editing?.id ? "ذخیره تغییرات" : "ثبت"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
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

      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        mode={pickerMode}
        onSelect={(selected) => {
          const mediaList = Array.isArray(selected) ? selected : [selected];
          if (!pickerFieldKey) {
            setPickerOpen(false);
            return;
          }
          const fieldType = fields.find((f) => f.key === pickerFieldKey)?.type;
          if (fieldType === "gallery") {
            setForm((f) => {
              const cur = Array.isArray(f[pickerFieldKey]) ? f[pickerFieldKey] : [];
              const next = [...cur, ...mediaList.map((m) => m.url)].slice(0, GALLERY_MAX);
              return { ...f, [pickerFieldKey]: next };
            });
          } else {
            setForm((f) => ({ ...f, [pickerFieldKey]: mediaList[0].url }));
          }
          setPickerFieldKey(null);
          setPickerOpen(false);
        }}
        title="انتخاب تصویر از کتابخانه"
        aiContext={{
          key: `entity:${entity}:${pickerFieldKey || "image"}`,
          title: `${title} · ${fields.find((field) => field.key === pickerFieldKey)?.label || "تصویر"}`,
          defaultPrompt: buildEntityImagePrompt({
            entity,
            title,
            fieldLabel: fields.find((field) => field.key === pickerFieldKey)?.label || "تصویر",
            fieldKey: pickerFieldKey || "image",
            record: form,
          }),
          aspect: fields.find((field) => field.key === pickerFieldKey)?.type === "gallery" ? "landscape" : "square",
        }}
      />
    </div>
    </Dialog.Root>
  );
}
