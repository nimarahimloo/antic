"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api } from "@/api";
import type { AccountRequest } from "@/api/account";
import { apiErrorMessage } from "@/lib/apiError";

const STATUS: Record<string, string> = {
  new: "جدید",
  contacted: "تماس گرفته شد",
  done: "پایان‌یافته",
};

export default function AccountRequestsPage() {
  const [rows, setRows] = useState<AccountRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function loadRequests() {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.account.requests();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setRows([]);
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api.account
      .requests()
      .then((data) => {
        if (active) setRows(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!active) return;
        setRows([]);
        setLoadError(apiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h1 className="font-display text-xl font-black text-foreground">درخواست‌های مشاوره</h1>
      <p className="mt-1 font-body text-xs text-muted-foreground">
        درخواست‌هایی که با شماره یا ایمیل شما ثبت شده‌اند
      </p>

      <div className="mt-6 overflow-hidden rounded-2xl border border-secondary/60 bg-card">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : loadError ? (
          <div role="alert" className="px-4 py-10 text-center">
            <p className="text-sm text-destructive">بارگذاری درخواست‌های مشاوره ناموفق بود: {loadError}</p>
            <button type="button" onClick={() => void loadRequests()} className="btn-ghost-gold mt-4">
              تلاش دوباره
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-muted-foreground">
            درخواستی یافت نشد. از صفحه{" "}
            <Link href="/contact" className="text-primary">
              تماس
            </Link>{" "}
            درخواست بفرستید.
          </p>
        ) : (
          <ul className="divide-y divide-secondary/40">
            {rows.map((r) => (
              <li key={String(r.id)} className="px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-body text-xs font-bold text-foreground">{String(r.name)}</p>
                  <span className="rounded-full border border-secondary px-2 py-0.5 text-xs text-muted-foreground">
                    {STATUS[String(r.status) as keyof typeof STATUS] || String(r.status || "new")}
                  </span>
                </div>
                <p className="mt-1 font-body text-xs text-muted-foreground">
                  {String(r.space_type || r.spaceType || "—")}
                  {" · "}
                  {r.created_date || r.createdAt
                    ? new Date(String(r.created_date || r.createdAt)).toLocaleDateString("fa-IR")
                    : ""}
                </p>
                {typeof r.message === "string" && r.message && (
                  <p className="mt-2 font-body text-xs text-foreground/80 line-clamp-2">{String(r.message)}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
