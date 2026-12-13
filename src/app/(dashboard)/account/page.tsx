"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { MapPin, FileText, User, Settings, Phone, ShoppingBag, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import type { AccountOverview, AccountRequest } from "@/api/account";

const REQUEST_STATUS: Record<string, string> = {
  new: "جدید",
  contacted: "تماس گرفته شد",
  done: "پایان‌یافته",
};

function requestDate(r: AccountRequest): string {
  const value = r.created_date || r.createdAt;
  return value ? new Date(value).toLocaleDateString("fa-IR") : "";
}

export default function AccountDashboardPage() {
  const { user, authChecked } = useAuth();
  const [overview, setOverview] = useState<AccountOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  async function loadOverview() {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await api.account.overview();
      // The shared request helper resolves to null on a 401; treat a missing
      // payload as "not loaded" rather than crashing the dashboard.
      setOverview(data ?? null);
    } catch (err) {
      setOverview(null);
      setOverviewError(apiErrorMessage(err));
    } finally {
      setOverviewLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.account.overview();
        if (!active) return;
        setOverview(data ?? null);
      } catch (err) {
        if (!active) return;
        setOverview(null);
        setOverviewError(apiErrorMessage(err));
      } finally {
        if (active) setOverviewLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const quickActions = [
    { label: "فروشگاه اکسسوری", href: "/shop", icon: ShoppingBag },
    { label: "تماس با ما", href: "/contact", icon: Phone },
    { label: "آدرس‌ها", href: "/account/addresses", icon: MapPin },
    { label: "درخواست‌ها", href: "/account/requests", icon: FileText },
    { label: "تنظیمات پروفایل", href: "/account/profile", icon: Settings },
  ];

  if (!authChecked) {
    return (
      <div aria-busy="true">
        <p className="font-body text-sm text-muted-foreground" role="status">
          در حال بارگذاری حساب…
        </p>
      </div>
    );
  }

  const stats = overview?.stats;
  const recentRequests = overview?.recentRequests ?? [];
  const faNumber = (value: number) => value.toLocaleString("fa-IR");

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-xl font-black text-foreground">داشبورد</h1>
        <p className="mt-1 font-body text-xs text-muted-foreground">
          {user?.fullName ? `خوش آمدید، ${user.fullName}` : "مدیریت اطلاعات حساب"}
        </p>
      </div>

      {/* Welcome Card */}
      <Card className="mb-8 p-6 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
        <div className="flex flex-col items-center text-center lg:flex-row lg:items-center lg:justify-between lg:text-right">
          <div className="mb-4 lg:mb-0 lg:mr-8">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground mb-3">
              {user?.fullName?.charAt(0) || "ا"}
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">
              {user?.fullName || "کاربر عزیز"}
            </h2>
            <p className="font-body text-sm text-muted-foreground mt-1">{user?.email}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/shop" className="ds-btn ds-btn--outline ds-btn--sm">
              <ShoppingBag className="h-4 w-4" aria-hidden /> فروشگاه
            </Link>
            <Link href="/account/profile" className="ds-btn ds-btn--outline ds-btn--sm">
              <User className="h-4 w-4" aria-hidden /> پروفایل
            </Link>
          </div>
        </div>
      </Card>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Quick Actions */}
        <div className="lg:col-span-1 space-y-5">
          <h3 className="font-display text-lg font-black text-foreground">دسترسی سریع</h3>
          <div className="space-y-3">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex min-h-11 items-center gap-3 rounded-xl border border-secondary/60 bg-card p-4 transition-colors hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <action.icon className="h-5 w-5" aria-hidden />
                </div>
                <span className="font-body text-sm font-medium text-foreground">{action.label}</span>
              </Link>
            ))}
          </div>

          {/* Stats — counts come from GET /account/overview */}
          <Card className="mt-8 p-5">
            <h3 className="font-display text-lg font-black text-foreground mb-4">نمای کلی</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-body text-sm text-muted-foreground">تاریخ عضویت</span>
                <span className="font-display font-bold text-foreground">{user?.createdDate ? new Date(user.createdDate).toLocaleDateString("fa-IR") : "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-sm text-muted-foreground">شماره تماس</span>
                {user?.phone ? (
                  <span className="font-display font-bold text-foreground" dir="ltr">{user.phone}</span>
                ) : (
                  <Link
                    href="/account/profile"
                    className="inline-flex min-h-11 items-center font-body text-sm font-bold text-primary hover:underline"
                  >
                    افزودن شماره تماس
                  </Link>
                )}
              </div>
              <div className="flex items-center justify-between">
                <Link href="/account/addresses" className="inline-flex min-h-11 items-center font-body text-sm text-muted-foreground hover:text-primary">
                  آدرس‌های ثبت‌شده
                </Link>
                <span className="font-display font-bold text-foreground">
                  {overviewLoading ? "…" : stats ? faNumber(stats.addresses) : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <Link href="/account/requests" className="inline-flex min-h-11 items-center font-body text-sm text-muted-foreground hover:text-primary">
                  درخواست‌های مشاوره
                </Link>
                <span className="font-display font-bold text-foreground">
                  {overviewLoading ? "…" : stats ? faNumber(stats.requests) : "—"}
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-8">
          {/* Recent consultation requests */}
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-black text-foreground">آخرین درخواست‌ها</h3>
              <Link href="/account/requests" className="ds-arrow-link">
                مشاهده همه
              </Link>
            </div>
            <Card className="overflow-hidden">
              {overviewLoading ? (
                <div className="flex justify-center py-12" aria-busy="true">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : overviewError ? (
                <div role="alert" className="px-4 py-10 text-center">
                  <p className="text-sm text-destructive">بارگذاری درخواست‌ها ناموفق بود: {overviewError}</p>
                  <button type="button" onClick={() => void loadOverview()} className="btn-ghost-gold mt-4">
                    تلاش دوباره
                  </button>
                </div>
              ) : recentRequests.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  هنوز درخواستی ثبت نشده است. از صفحه{" "}
                  <Link href="/contact" className="text-primary">
                    تماس
                  </Link>{" "}
                  درخواست مشاوره بفرستید.
                </p>
              ) : (
                <ul className="divide-y divide-secondary/40">
                  {recentRequests.map((r) => (
                    <li key={String(r.id)} className="px-4 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-body text-xs font-bold text-foreground">
                          {String(r.name || r.full_name || r.fullName || "درخواست مشاوره")}
                        </p>
                        <span className="rounded-full border border-secondary px-2 py-0.5 text-xs text-muted-foreground">
                          {REQUEST_STATUS[String(r.status || "new")] || String(r.status || "new")}
                        </span>
                      </div>
                      <p className="mt-1 font-body text-xs text-muted-foreground">
                        {String(r.space_type || r.spaceType || "—")}
                        {requestDate(r) ? (
                          <>
                            {" · "}
                            {requestDate(r)}
                          </>
                        ) : null}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Contact to order */}
          <div>
            <h3 className="font-display text-lg font-black text-foreground mb-5">ثبت سفارش</h3>
            <Card className="p-8 text-center">
              <Phone className="mx-auto h-12 w-12 text-primary mb-4" aria-hidden="true" />
              <h4 className="font-display text-lg font-bold text-foreground mb-2">سفارش فقط با تماس با ادمین</h4>
              <p className="font-body text-sm text-muted-foreground mb-6 max-w-xl mx-auto">
                برای اطلاع از قیمت و ثبت سفارش، از طریق فرم تماس یا شماره تماس درج‌شده در سایت با ما در ارتباط باشید.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link href="/contact" className="ds-btn ds-btn--primary ds-btn--sm">
                  <Phone className="h-4 w-4" aria-hidden /> تماس با ما
                </Link>
                <Link href="/shop" className="ds-btn ds-btn--outline ds-btn--sm">
                  <ShoppingBag className="h-4 w-4" aria-hidden /> مشاهده فروشگاه
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
