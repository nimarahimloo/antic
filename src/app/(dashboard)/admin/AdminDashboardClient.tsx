"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { request } from "@/api";
import {
  Users,
  Package,
  ShoppingBag,
  FolderOpen,
  FileText,
  Sparkles,
  KeyRound,
  UploadCloud,
  Image as ImageIcon,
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
  { href: "/admin/requests", label: "درخواست‌های مشاوره", desc: "پیگیری لیدها", icon: FileText },
  { href: "/admin/models", label: "پارچه‌های کاتالوگ", desc: "مدیریت پارچه‌ها", icon: Package },
  { href: "/admin/products", label: "محصولات فروشگاه", desc: "اکسسوری و ملزومات", icon: ShoppingBag },
  { href: "/admin/workspace", label: "فضای کاری AI", desc: "تولید و ویرایش محتوا", icon: Sparkles },
  { href: "/admin/model-connections", label: "اتصال مدل‌های AI", desc: "کلید API و مدل‌های زنده", icon: KeyRound },
  { href: "/admin/bulk-upload", label: "بارگذاری گروهی", desc: "ورود سریع داده", icon: UploadCloud },
  { href: "/admin/media", label: "کتابخانه رسانه", desc: "تصاویر و فایل‌ها", icon: ImageIcon },
];

export default function AdminDashboardClient({
  initialStats = null,
}: {
  initialStats?: DashboardStats | null;
}) {
  const [stats, setStats] = useState<DashboardStats | null>(initialStats);
  const [isLoading, setIsLoading] = useState(!initialStats);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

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

  const displayed = (value: number | undefined) =>
    isLoading ? "…" : typeof value === "number" ? formatCount(value) : "—";

  const statCards = [
    { title: "کاربران", value: displayed(stats?.totalUsers), icon: Users, tone: "text-primary" },
    { title: "محصولات", value: displayed(stats?.totalProducts), icon: ShoppingBag, tone: "text-primary" },
    { title: "پارچه‌ها", value: displayed(stats?.totalModels), icon: Package, tone: "text-primary" },
    { title: "دسته‌ها", value: displayed(stats?.totalCategories), icon: FolderOpen, tone: "text-primary" },
    { title: "درخواست‌ها", value: displayed(stats?.totalRequests), icon: FileText, tone: "text-primary" },
  ];

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card/50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="ds-eyebrow">پنل مدیریت</p>
          <h1 className="ds-display mt-2 text-3xl">داشبورد</h1>
          <p className="mt-2 max-w-xl font-body text-sm leading-7 text-muted-foreground">
            نمای کلی آمار و میانبرهای سریع مدیریت پرده آنتیک.
          </p>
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="ds-card p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-body text-xs text-muted-foreground">{card.title}</span>
                <Icon className={`h-4 w-4 ${card.tone}`} />
              </div>
              <p className="font-display text-2xl font-bold text-foreground">{card.value}</p>
            </div>
          );
        })}
      </div>

      <div>
        <h2 className="mb-4 font-display text-lg font-bold text-foreground">میانبرها</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-4 transition-colors hover:border-primary/40"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 font-display text-sm font-bold text-foreground">
                    {item.label}
                    <ArrowLeft className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <span className="mt-0.5 block font-body text-xs text-muted-foreground">
                    {item.desc}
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
