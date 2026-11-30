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
  UploadCloud,
  Image as ImageIcon,
  ArrowLeft,
} from "lucide-react";
import PageHero from "@/components/PageHero";

interface DashboardStats {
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
  { href: "/admin/models", label: "مدل‌های پرده", desc: "مدیریت کاتالوگ", icon: Package },
  { href: "/admin/products", label: "محصولات فروشگاه", desc: "اکسسوری و ملزومات", icon: ShoppingBag },
  { href: "/admin/workspace", label: "فضای کاری AI", desc: "تولید و ویرایش محتوا", icon: Sparkles },
  { href: "/admin/bulk-upload", label: "بارگذاری گروهی", desc: "ورود سریع داده", icon: UploadCloud },
  { href: "/admin/media", label: "کتابخانه رسانه", desc: "تصاویر و فایل‌ها", icon: ImageIcon },
];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);

    request<DashboardStats>("/diagnostic/overview")
      .then((overview) => {
        if (active) setStats(overview);
      })
      .catch(() => {
        if (active) {
          setLoadError("دریافت آمار داشبورد ناموفق بود. اتصال به سرور را بررسی و دوباره تلاش کنید.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadVersion]);

  const displayed = (value: number | undefined) =>
    isLoading ? "…" : typeof value === "number" ? formatCount(value) : "—";

  const statCards = [
    { title: "کاربران", value: displayed(stats?.totalUsers), icon: Users, tone: "text-sky-400" },
    { title: "محصولات", value: displayed(stats?.totalProducts), icon: ShoppingBag, tone: "text-violet-400" },
    { title: "مدل‌های پرده", value: displayed(stats?.totalModels), icon: Package, tone: "text-orange-400" },
    { title: "دسته‌ها", value: displayed(stats?.totalCategories), icon: FolderOpen, tone: "text-primary" },
    { title: "درخواست‌ها", value: displayed(stats?.totalRequests), icon: FileText, tone: "text-amber-400" },
  ];

  return (
    <div className="bg-background">
      <PageHero
        pageKey="admin-dashboard"
        eyebrow="پنل مدیریت"
        title="داشبورد"
        description="نمای کلی محتوا، کاتالوگ و درخواست‌ها"
      />

      <section className="ds-section !py-10">
        <div className="ds-container">
          {loadError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
            >
              <p className="text-foreground">{loadError}</p>
              <button
                type="button"
                onClick={() => setReloadVersion((v) => v + 1)}
                className="rounded-full border border-border px-4 py-2 font-medium transition-colors hover:bg-muted"
              >
                تلاش مجدد
              </button>
            </div>
          )}

          <div
            className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            aria-busy={isLoading}
          >
            {statCards.map((stat) => (
              <div
                key={stat.title}
                className="ds-card flex items-center justify-between gap-3 p-5 transition-shadow hover:shadow-[var(--ds-shadow-soft)]"
              >
                <div>
                  <p className="font-body text-xs text-muted-foreground">{stat.title}</p>
                  <p className="mt-1 font-display text-2xl font-black tracking-tight text-foreground">
                    {stat.value}
                  </p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 ${stat.tone}`}>
                  <stat.icon className="h-5 w-5" aria-hidden />
                </div>
              </div>
            ))}
          </div>

          <div className="mb-5">
            <p className="ds-eyebrow">میانبرها</p>
            <h2 className="ds-title mt-1">دسترسی سریع</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="ds-card group flex items-start gap-4 p-5 transition-all hover:border-primary/35 hover:shadow-[var(--ds-shadow-gold)]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold text-foreground group-hover:text-primary">
                    {item.label}
                  </p>
                  <p className="mt-1 font-body text-xs text-muted-foreground">{item.desc}</p>
                </div>
                <ArrowLeft
                  className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-1 group-hover:text-primary"
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
