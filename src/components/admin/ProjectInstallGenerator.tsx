"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Images, Loader2, Sparkles, X } from "lucide-react";
import { api } from "@/api";
import { renderApi, type RenderFabric } from "@/api/render";
import { FabricPicker } from "@/components/admin/FabricPicker";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { cn } from "@/lib/utils";

interface ProjectRow {
  id: string;
  title: string;
  category_slug?: string;
  subcategory?: string;
  relatedCurtainModelIds?: string[];
}

interface GenerateResult {
  modelId: string;
  code: string;
  ok: boolean;
  message: string;
}

function faNumber(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("fa-IR") : String(value ?? "");
}

/**
 * Generate smart-motor install views from a project (نمونه اجرا):
 * the admin picks fabrics from the catalog (server-paginated, so it scales to
 * thousands), outputs are produced per selected fabric model, linked to the
 * project, and land in the Window Settings review queue (InstallReviewManager)
 * where an admin confirms or rejects them for the public catalog.
 */
export default function ProjectInstallGenerator() {
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [projectId, setProjectId] = useState("");
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [selectedFabrics, setSelectedFabrics] = useState<RenderFabric[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingSelection, setLoadingSelection] = useState(false);
  const [busy, setBusy] = useState(false);
  const [currentCode, setCurrentCode] = useState<string | null>(null);
  const [results, setResults] = useState<GenerateResult[]>([]);
  const [error, setError] = useState("");
  const selectionRequestRef = useRef(0);

  useEffect(() => {
    let alive = true;
    api.entities.Project.list("-updated_date", 200)
      .then((projectRows) => {
        if (alive) setProjects((Array.isArray(projectRows) ? projectRows : []) as ProjectRow[]);
      })
      .catch((err) => {
        if (alive) setError(apiErrorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, []);

  const project = useMemo(
    () => projects?.find((p) => p.id === projectId) ?? null,
    [projects, projectId],
  );

  const handleProjectChange = (id: string) => {
    setProjectId(id);
    setResults([]);
    setError("");

    const next = projects?.find((p) => p.id === id);
    const linked = next?.relatedCurtainModelIds ?? [];
    setLinkedIds(linked);

    // Load the linked fabrics by id so the selection shows real codes/names.
    const requestId = ++selectionRequestRef.current;
    setSelectedFabrics([]);
    if (linked.length === 0) {
      setLoadingSelection(false);
      return;
    }

    setLoadingSelection(true);
    renderApi
      .fabrics({ ids: linked })
      .then((page) => {
        if (selectionRequestRef.current !== requestId) return;
        setSelectedFabrics(Array.isArray(page.items) ? page.items : []);
      })
      .catch((err) => {
        if (selectionRequestRef.current !== requestId) return;
        setError(apiErrorMessage(err));
      })
      .finally(() => {
        if (selectionRequestRef.current === requestId) setLoadingSelection(false);
      });
  };

  const handleGenerate = async () => {
    if (!project || busy || selectedFabrics.length === 0) return;
    setError("");
    setResults([]);
    setBusy(true);
    const out: GenerateResult[] = [];
    try {
      const selectedIds = selectedFabrics.map((fabric) => fabric.id);
      const missingLinkIds = selectedIds.filter((id) => !linkedIds.includes(id));
      if (missingLinkIds.length > 0) {
        const merged = [...linkedIds, ...missingLinkIds];
        await api.entities.Project.update(project.id, {
          relatedCurtainModelIds: merged,
        });
        setLinkedIds(merged);
        setProjects((prev) =>
          prev
            ? prev.map((p) => (p.id === project.id ? { ...p, relatedCurtainModelIds: merged } : p))
            : prev,
        );
      }

      for (const fabric of selectedFabrics) {
        setCurrentCode(fabric.code);
        try {
          const res = (await api.functions.invoke("generateInstallImage", {
            model_id: fabric.id,
            regenerate: true,
          })) as { data?: { auto_approved?: boolean; score?: number; install_image?: string } } | undefined;
          const data = res?.data;
          const okMessage = data?.auto_approved
            ? `تأیید خودکار شد — امتیاز ${faNumber(data?.score)}/۱۰`
            : `در صف بازبینی تنظیمات پنجره قرار گرفت — امتیاز ${faNumber(data?.score)}/۱۰`;
          out.push({ modelId: fabric.id, code: fabric.code, ok: true, message: okMessage });
          setResults([...out]);
          setSelectedFabrics((prev) =>
            prev.map((f) =>
              f.id === fabric.id
                ? {
                    ...f,
                    install_image: data?.install_image ?? f.install_image,
                    install_status: data?.auto_approved ? "approved" : "pending",
                  }
                : f,
            ),
          );
        } catch (err) {
          out.push({
            modelId: fabric.id,
            code: fabric.code,
            ok: false,
            message: apiErrorMessage(err),
          });
          setResults([...out]);
        }
      }
      adminToasts.success("تولید نماهای نصب پروژه پایان یافت");
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
      setCurrentCode(null);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-secondary/60 bg-card p-5">
      <span className="eyebrow mb-2 block">تولید نمای نصب از پروژه</span>
      <p className="mb-4 text-xs leading-6 text-muted-foreground">
        برای هر پارچهٔ انتخاب‌شده، نمای نصب از <strong>تصویر همان پارچه</strong> روی قالب سبز
        دسته‌اش تولید می‌شود و در صف بازبینی «تنظیمات پنجره» قرار می‌گیرد؛ پس از تأیید آنجا، نما در
        کاتالوگ بر اساس همان مدل و دسته/زیردسته‌اش به مشتریان نمایش داده می‌شود.
      </p>

      {error ? (
        <p className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {!projects ? (
        <div className="flex justify-center py-5" role="status" aria-label="در حال بارگذاری">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
        </div>
      ) : projects.length === 0 ? (
        <p className="text-xs text-muted-foreground">هنوز پروژه‌ای ثبت نشده است.</p>
      ) : (
        <div className="space-y-4">
          <div>
            <label htmlFor="project-install-project" className="mb-1.5 block font-body text-xs text-muted-foreground">
              پروژه (نمونه اجرا)
            </label>
            <select
              id="project-install-project"
              value={projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              disabled={busy}
              className="min-h-11 w-full rounded-xl border border-secondary bg-background px-3 py-2 font-body text-sm text-foreground"
            >
              <option value="">— انتخاب کنید —</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {project ? (
            <>
              <div className="rounded-xl border border-secondary/60 bg-background p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    disabled={busy || loadingSelection}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-3 font-body text-xs font-bold text-primary disabled:opacity-50"
                  >
                    {loadingSelection ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Images className="h-4 w-4" aria-hidden />
                    )}
                    {selectedFabrics.length ? "تغییر پارچه‌های انتخاب‌شده" : "انتخاب پارچه از کتابخانه"}
                  </button>
                  <span className="font-body text-xs text-muted-foreground" role="status" aria-live="polite">
                    {loadingSelection
                      ? "در حال بارگذاری پارچه‌های مرتبط…"
                      : selectedFabrics.length > 0
                        ? `${faNumber(selectedFabrics.length)} پارچه انتخاب شده است.`
                        : linkedIds.length > 0
                          ? `${faNumber(linkedIds.length)} پارچه به این پروژه مرتبط است؛ آن‌ها را در انتخابگر ببینید.`
                          : "هنوز پارچه‌ای انتخاب نشده است."}
                  </span>
                </div>

                {selectedFabrics.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedFabrics.map((fabric) => (
                      <span
                        key={fabric.id}
                        className="inline-flex max-w-full items-center gap-1 rounded-lg border border-secondary/70 bg-card px-2 py-1 font-body text-xs text-foreground"
                      >
                        <span className="truncate" dir="ltr">
                          {fabric.code}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFabrics((prev) => prev.filter((item) => item.id !== fabric.id))
                          }
                          disabled={busy}
                          aria-label={`حذف پارچهٔ ${fabric.code} از انتخاب`}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                        >
                          <X className="h-3 w-3" aria-hidden />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={busy || loadingSelection || selectedFabrics.length === 0}
                  className="btn-gold inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden />
                  )}
                  {busy
                    ? `در حال تولید… ${currentCode ?? ""}`
                    : `تولید نمای نصب برای ${faNumber(selectedFabrics.length)} پارچه`}
                </button>
                <span className="font-body text-xs text-muted-foreground" role="status" aria-live="polite">
                  {selectedFabrics.length > 0
                    ? `${faNumber(selectedFabrics.length)} پارچه انتخاب شده است.`
                    : "پارچه‌ای انتخاب نشده است."}
                </span>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">ابتدا یک پروژه انتخاب کنید.</p>
          )}

          {results.length > 0 ? (
            <div className="space-y-2">
              <ul className="space-y-1.5" aria-label="نتیجه تولید">
                {results.map((r) => (
                  <li
                    key={r.modelId}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2.5 font-body text-xs leading-5",
                      r.ok
                        ? "border-primary/40 bg-primary/5 text-foreground"
                        : "border-destructive/40 bg-destructive/5 text-destructive",
                    )}
                  >
                    {r.ok ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                    ) : (
                      <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    )}
                    <span>
                      <span className="font-bold">{r.code}</span> — {r.message}
                    </span>
                  </li>
                ))}
              </ul>
              <Link href="/admin/window" className="ds-btn ds-btn--outline ds-btn--sm inline-flex">
                بازبینی و تأیید در تنظیمات پنجره
              </Link>
            </div>
          ) : null}
        </div>
      )}

      <FabricPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selected={selectedFabrics}
        onConfirm={(items) => {
          setSelectedFabrics(items);
          setPickerOpen(false);
        }}
        title="انتخاب پارچه برای نمای نصب پروژه"
      />
    </div>
  );
}
