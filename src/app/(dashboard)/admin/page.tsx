"use client";

import { useEffect, useState } from "react";
import { request } from "@/api";
import { Card } from "@/components/ui/card";
import { Users, Package, ShoppingBag, FolderOpen, FileText } from "lucide-react";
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
    { title: "کاربران ثبت‌نام‌شده", value: displayed(stats?.totalUsers), icon: Users, color: "text-blue-500" },
    { title: "محصولات کاتالوگ", value: displayed(stats?.totalProducts), icon: ShoppingBag, color: "text-purple-500" },
    { title: "مدل‌های پرده", value: displayed(stats?.totalModels), icon: Package, color: "text-orange-500" },
    { title: "دسته‌بندی‌های پرده", value: displayed(stats?.totalCategories), icon: FolderOpen, color: "text-primary" },
    { title: "درخواست‌های مشاوره", value: displayed(stats?.totalRequests), icon: FileText, color: "text-amber-500" },
  ];

  return (
    <div className="bg-background">
      <PageHero
        pageKey="admin-dashboard"
        eyebrow="پنل مدیریت"
        title="داشبورد"
        description="نمای کلی مدیریت محتوا و کاتالوگ"
      />

      <section className="mx-auto max-w-7xl px-5 py-8 lg:px-10 lg:py-12">
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
          >
            <p className="text-foreground">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadVersion((version) => version + 1)}
              className="rounded-lg border border-border px-4 py-2 font-medium text-foreground transition-colors hover:bg-muted"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        <div
          className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
          aria-busy={isLoading}
        >
          {statCards.map((stat) => (
            <Card key={stat.title} className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-body text-sm text-muted-foreground">{stat.title}</p>
                  <p className="mt-1 font-display text-2xl font-black text-foreground">
                    {stat.value}
                  </p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 ${stat.color}`}>
                  <stat.icon className="h-6 w-6" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
