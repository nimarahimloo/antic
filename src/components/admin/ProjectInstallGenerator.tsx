"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { OptimizedImage } from "@/components/ui/image";
import { cn } from "@/lib/utils";

interface ProjectRow {
  id: string;
  title: string;
  category_slug?: string;
  subcategory?: string;
  relatedCurtainModelIds?: string[];
}

interface ModelRow {
  id: string;
  code: string;
  name: string;
  image?: string;
  category_slug?: string;
  subcategory?: string;
  install_image?: string;
  install_status?: string;
}

interface GenerateResult {
  modelId: string;
  code: string;
  ok: boolean;
  message: string;
}

const STATUS_BADGE: Record<string, [string, string]> = {
  approved: ["تأییدشده", "border-primary/60 text-primary"],
  rejected: ["ردشده", "border-destructive/60 text-destructive"],
  pending: ["در انتظار بازبینی", "border-amber-500/60 text-amber-600 dark:text-amber-400"],
};

function faNumber(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("fa-IR") : String(value ?? "");
}

/**
 * Generate smart-motor install views from a project (نمونه اجرا):
 * outputs are produced per selected fabric model, linked to the project,
 * and land in the Window Settings review queue (InstallReviewManager)
 * where an admin confirms or rejects them for the public catalog.
 */
export default function ProjectInstallGenerator() {
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [models, setModels] = useState<ModelRow[]>([]);
  const [projectId, setProjectId] = useState("");
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentCode, setCurrentCode] = useState<string | null>(null);
  const [results, setResults] = useState<GenerateResult[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.entities.Project.list("-updated_date", 200),
      api.entities.CurtainModel.list("code", 500),
    ])
      .then(([projectRows, modelRows]) => {
        if (!alive) return;
        setProjects((Array.isArray(projectRows) ? projectRows : []) as ProjectRow[]);
        setModels((Array.isArray(modelRows) ? modelRows : []) as ModelRow[]);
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

  const visibleModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? models.filter(
          (m) =>
            m.code?.toLowerCase().includes(q) || m.name?.toLowerCase().includes(q),
        )
      : models;
    return [...filtered].sort((a, b) => {
      if (!project) return String(a.code).localeCompare(String(b.code));
      const aInCategory = a.category_slug === project.category_slug ? 0 : 1;
      const bInCategory = b.category_slug === project.category_slug ? 0 : 1;
      if (aInCategory !== bInCategory) return aInCategory - bInCategory;
      return String(a.code).localeCompare(String(b.code));
    });
  }, [models, search, project]);

  const handleProjectChange = (id: string) => {
    setProjectId(id);
    setResults([]);
    setError("");
    const next = projects?.find((p) => p.id === id);
    const linked = next?.relatedCurtainModelIds ?? [];
    setLinkedIds(linked);
    setCheckedIds(new Set(linked));
  };

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleGenerate = async () => {
    if (!project || busy || checkedIds.size === 0) return;
    setError("");
    setResults([]);
    setBusy(true);
    const out: GenerateResult[] = [];
    try {
      const missingLinkIds = [...checkedIds].filter((id) => !linkedIds.includes(id));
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

      for (const model of models.filter((m) => checkedIds.has(m.id))) {
        setCurrentCode(model.code);
        try {
          const res = (await api.functions.invoke("generateInstallImage", {
            model_id: model.id,
            regenerate: true,
          })) as { data?: { auto_approved?: boolean; score?: number; install_image?: string } } | undefined;
          const data = res?.data;
          const okMessage = data?.auto_approved
            ? `تأیید خودکار شد — امتیاز ${faNumber(data?.score)}/۱۰`
            : `در صف بازبینی تنظیمات پنجره قرار گرفت — امتیاز ${faNumber(data?.score)}/۱۰`;
          out.push({ modelId: model.id, code: model.code, ok: true, message: okMessage });
          setResults([...out]);
          setModels((prev) =>
            prev.map((m) =>
              m.id === model.id
                ? {
                    ...m,
                    install_image: data?.install_image ?? m.install_image,
                    install_status: data?.auto_approved ? "approved" : "pending",
                  }
                : m,
            ),
          );
        } catch (err) {
          out.push({
            modelId: model.id,
            code: model.code,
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
        برای هر مدل پارچهٔ انتخاب‌شده، نمای نصب با موتور هوشمند تولید می‌شود و در صف بازبینی
        «تنظیمات پنجره» قرار می‌گیرد؛ پس از تأیید آنجا، نما در کاتالوگ بر اساس همان مدل و
        دسته/زیردسته‌اش به مشتریان نمایش داده می‌شود.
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
          <div className="grid gap-3 sm:grid-cols-2">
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
            <div>
              <label htmlFor="project-install-search" className="mb-1.5 block font-body text-xs text-muted-foreground">
                جستجوی مدل پارچه
              </label>
              <input
                id="project-install-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                disabled={busy || !project}
                placeholder="کد یا نام مدل…"
                className="min-h-11 w-full rounded-xl border border-secondary bg-background px-3 py-2 font-body text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary"
              />
            </div>
          </div>

          {project ? (
            <>
              <p className="font-body text-xs text-muted-foreground" role="status" aria-live="polite">
                {linkedIds.length > 0
                  ? `${faNumber(linkedIds.length)} مدل به این پروژه مرتبط است.`
                  : "مدلی به این پروژه مرتبط نیست؛ مدل‌های پارچه را انتخاب کنید تا مرتبط و تولید شوند."}
              </p>

              {visibleModels.length === 0 ? (
                <p className="text-xs text-muted-foreground">مدلی با این جستجو یافت نشد.</p>
              ) : (
                <ul className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-secondary/60 bg-background p-2" aria-label="مدل‌های پارچه">
                  {visibleModels.map((m) => {
                    const checked = checkedIds.has(m.id);
                    const linked = linkedIds.includes(m.id);
                    const [badgeLabel, badgeCls] = STATUS_BADGE[m.install_status ?? ""] ?? [
                      m.install_image ? "بازبینی‌نشده" : "بدون نما",
                      "border-secondary text-muted-foreground",
                    ];
                    return (
                      <li key={m.id}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-secondary/40">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleChecked(m.id)}
                            disabled={busy}
                            aria-label={`انتخاب مدل ${m.code}`}
                            className="h-5 w-5 shrink-0"
                            style={{ accentColor: "hsl(var(--primary))" }}
                          />
                          {m.image ? (
                            <OptimizedImage
                              src={m.image}
                              alt=""
                              width={44}
                              height={44}
                              className="h-11 w-11 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary/40 font-body text-xs text-muted-foreground" aria-hidden="true">
                              —
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-body text-sm font-bold text-foreground">
                              {m.code} — {m.name}
                            </span>
                            <span className="block truncate font-body text-xs text-muted-foreground">
                              {[m.category_slug, m.subcategory].filter(Boolean).join(" · ") || "بدون دسته"}
                            </span>
                          </span>
                          {linked ? (
                            <span className="shrink-0 rounded-full border border-primary/50 px-2 py-0.5 font-body text-xs text-primary">
                              مرتبط با پروژه
                            </span>
                          ) : null}
                          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 font-body text-xs", badgeCls)}>
                            {badgeLabel}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={busy || checkedIds.size === 0}
                  className="btn-gold inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden />
                  )}
                  {busy
                    ? `در حال تولید… ${currentCode ?? ""}`
                    : `تولید نمای نصب برای ${faNumber(checkedIds.size)} مدل`}
                </button>
                <span className="font-body text-xs text-muted-foreground" role="status" aria-live="polite">
                  {checkedIds.size > 0 ? `${faNumber(checkedIds.size)} مدل انتخاب شده است.` : "مدلی انتخاب نشده است."}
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
    </div>
  );
}
