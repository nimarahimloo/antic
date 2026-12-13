"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, request } from "@/api";
import { RecordPreviewDialog } from "@/components/admin/RecordPreviewDialog";
import {
  Users,
  Package,
  ShoppingBag,
  FolderOpen,
  FolderTree,
  ClipboardList,
  FileText,
  Sparkles,
  KeyRound,
  UploadCloud,
  Image as ImageIcon,
  Palette,
  Settings,
  Activity,
  SlidersHorizontal,
  ArrowLeft,
} from "lucide-react";

export interface DashboardStats {
  totalUsers: number;
  totalProducts: number;
  totalModels: number;
  totalCategories: number;
  totalRequests: number;
}

function formatCount(value: number): string {
  return value.toLocaleString("fa-IR");
}

const QUICK_LINKS = [
  { href: "/admin/requests", label: "درخواست‌های مشاوره", icon: FileText },
  { href: "/admin/models", label: "پارچه‌های کاتالوگ", icon: Package },
  { href: "/admin/categories", label: "دسته‌بندی‌ها", icon: FolderTree },
  { href: "/admin/products", label: "محصولات فروشگاه", icon: ShoppingBag },
  { href: "/admin/projects", label: "نمونه‌های اجرا", icon: ClipboardList },
  { href: "/admin/collections", label: "مجموعه‌ها", icon: FolderOpen },
  { href: "/admin/settings/?tab=harmony", label: "هارمونی بافت و رنگ", icon: Palette },
  { href: "/admin/bulk-upload", label: "بارگذاری گروهی", icon: UploadCloud },
  { href: "/admin/media", label: "کتابخانه رسانه", icon: ImageIcon },
  { href: "/admin/workspace", label: "فضای کاری هوش مصنوعی", icon: Sparkles },
  { href: "/admin/model-connections", label: "اتصال مدل‌های AI", icon: KeyRound },
  { href: "/admin/window", label: "تنظیمات پنجره و رندر", icon: SlidersHorizontal },
  { href: "/admin/settings", label: "تنظیمات سایت", icon: Settings },
  { href: "/admin/diagnostics", label: "تشخیص مشکلات", icon: Activity },
];

const REQUEST_STATUS_LABELS: Record<string, string> = {
  new: "جدید",
  contacted: "تماس گرفته شد",
  done: "پایان‌یافته",
};

export default function AdminDashboardClient({
  initialStats = null,
}: {
  initialStats?: DashboardStats | null;
}) {
  const [stats, setStats] = useState<DashboardStats | null>(initialStats);
  const [isLoading, setIsLoading] = useState(!initialStats);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [recentRequests, setRecentRequests] = useState<Record<string, unknown>[] | null>(null);
  const [previewRequest, setPreviewRequest] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (initialStats && reloadVersion === 0) return;
    let active = true;

    request<DashboardStats>("/diagnostic/overview")
      .then((overview) => {
        if (active) setStats(overview);
      })
      .catch(() => {
        if (active) {
          setLoadError(
            "دریافت آمار داشبورد ناموفق بود. اتصال به سرور را بررسی و دوباره تلاش کنید.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadVersion, initialStats]);

  // Latest consultation requests for a quick glance (failures just hide detail).
  useEffect(() => {
    let active = true;
    api.entities.ConsultationRequest.list("-created_date", 5)
      .then((data) => {
        if (active) setRecentRequests(((data || []) as Record<string, unknown>[]).slice(0, 5));
      })
      .catch(() => {
        if (active) setRecentRequests([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const statCards = [
    { title: "کاربران", value: stats?.totalUsers, icon: Users, href: undefined as string | undefined },
    { title: "محصولات", value: stats?.totalProducts, icon: ShoppingBag, href: "/admin/products" },
    { title: "پارچه‌ها", value: stats?.totalModels, icon: Package, href: "/admin/models" },
    { title: "دسته‌ها", value: stats?.totalCategories, icon: FolderOpen, href: "/admin/categories" },
    { title: "درخواست‌ها", value: stats?.totalRequests, icon: FileText, href: "/admin/requests" },
  ];

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="ds-display text-2xl">داشبورد</h1>
        </div>
        <Link href="/" className="ds-btn ds-btn--outline ds-btn--sm shrink-0">
          مشاهده سایت
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>
      </header>

      {loadError && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 font-body text-sm text-destructive">
          {loadError}{" "}
          <button
            type="button"
            className="font-bold underline"
            onClick={() => {
              setIsLoading(true);
              setLoadError(null);
              setReloadVersion((v) => v + 1);
            }}
          >
            تلاش مجدد
          </button>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          const inner = (
            <>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-body text-xs text-muted-foreground">{card.title}</span>
                <Icon className="h-4 w-4 text-primary" aria-hidden />
              </div>
              {isLoading ? (
                <span className="block h-6 w-12 animate-pulse rounded-md bg-secondary/60 motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <p className="font-display text-xl font-bold text-foreground">
                  {typeof card.value === "number" ? formatCount(card.value) : "—"}
                </p>
              )}
            </>
          );
          return card.href ? (
            <Link
              key={card.title}
              href={card.href}
              className="ds-card block p-3.5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={`مدیریت ${card.title}`}
            >
              {inner}
            </Link>
          ) : (
            <div key={card.title} className="ds-card p-3.5">
              {inner}
            </div>
          );
        })}
      </div>
      {isLoading ? <span className="sr-only" role="status">در حال بارگذاری آمار…</span> : null}

      <section aria-labelledby="recent-requests-heading">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 id="recent-requests-heading" className="font-display text-base font-bold text-foreground">
            آخرین درخواست‌های مشاوره
          </h2>
          <Link href="/admin/requests" className="ds-arrow-link">
            مشاهده همه درخواست‌ها
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
          {recentRequests === null ? (
            <div className="space-y-2 p-3" role="status" aria-label="در حال بارگذاری درخواست‌ها">
              {[0, 1, 2].map((row) => (
                <div key={row} aria-hidden="true" className="flex items-center gap-3">
                  <div className="h-4 w-24 animate-pulse rounded-md bg-secondary/50 motion-reduce:animate-none" style={{ animationDelay: `${row * 120}ms` }} />
                  <div className="h-4 w-20 animate-pulse rounded-md bg-secondary/40 motion-reduce:animate-none" />
                  <div className="ms-auto h-5 w-14 animate-pulse rounded-full bg-secondary/50 motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          ) : recentRequests.length === 0 ? (
            <p className="px-3 py-5 text-center font-body text-xs text-muted-foreground">
              هنوز درخواستی ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {recentRequests.map((request) => {
                const statusValue = String(request.status || "new");
                const created = request.created_date ? new Date(String(request.created_date)) : null;
                return (
                  <li key={String(request.id)}>
                    <button
                      type="button"
                      onClick={() => setPreviewRequest(request)}
                      className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-2 text-right transition-colors hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    >
                      <span className="font-display text-xs font-bold text-foreground">
                        {String(request.name || "بدون نام")}
                      </span>
                      {request.phone ? (
                        <span dir="ltr" className="font-body text-xs text-muted-foreground">
                          {String(request.phone)}
                        </span>
                      ) : null}
                      <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 font-body text-[11px] text-primary">
                        {REQUEST_STATUS_LABELS[statusValue] || statusValue}
                      </span>
                      {created && !Number.isNaN(created.getTime()) ? (
                        <time className="ms-auto font-body text-[11px] text-muted-foreground">
                          {created.toLocaleDateString("fa-IR")}
                        </time>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {previewRequest ? (
        <RecordPreviewDialog
          open={Boolean(previewRequest)}
          onOpenChange={(open) => {
            if (!open) setPreviewRequest(null);
          }}
          title={String(previewRequest.name || "درخواست مشاوره")}
          items={[
            ...(previewRequest.phone
              ? [
                  {
                    label: "شماره تماس",
                    value: (
                      <a href={`tel:${String(previewRequest.phone)}`} dir="ltr" className="text-primary">
                        {String(previewRequest.phone)}
                      </a>
                    ),
                  },
                ]
              : []),
            {
              label: "وضعیت",
              value:
                REQUEST_STATUS_LABELS[String(previewRequest.status || "new")] || String(previewRequest.status || "new"),
            },
            ...(previewRequest.reference ? [{ label: "مرجع", value: String(previewRequest.reference) }] : []),
            ...(previewRequest.space_type ? [{ label: "نوع فضا", value: String(previewRequest.space_type) }] : []),
            ...(previewRequest.created_date
              ? [{ label: "تاریخ ثبت", value: new Date(String(previewRequest.created_date)).toLocaleDateString("fa-IR") }]
              : []),
            ...(previewRequest.message ? [{ label: "توضیحات", value: String(previewRequest.message), wide: true }] : []),
          ]}
        />
      ) : null}

      <div>
        <h2 className="mb-2.5 font-display text-base font-bold text-foreground">میانبرها</h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-2.5 rounded-xl border border-border/70 bg-card p-3 transition-colors hover:border-primary/40"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 font-display text-xs font-bold text-foreground">
                    {item.label}
                    <ArrowLeft className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
