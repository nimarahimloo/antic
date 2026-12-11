"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  Gauge,
  RefreshCw,
  Server,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type EventSource = "frontend" | "backend" | "process";
type CheckStatus = "ok" | "error" | "degraded" | string;

interface DiagnosticEvent {
  id: string;
  source: EventSource;
  kind: string;
  errorType: string | null;
  message: string;
  stack: string | null;
  route: string | null;
  method: string | null;
  statusCode: number | null;
  requestId: string | null;
  userAgent: string | null;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

interface EventsResponse {
  events: DiagnosticEvent[];
  total: number;
  limit: number;
  offset: number;
}

interface DiagnosticCheck {
  status: CheckStatus;
  message?: string;
  latency_ms?: number;
}

interface HealthResponse {
  status: CheckStatus;
  timestamp: string;
  checks: Record<string, DiagnosticCheck>;
}

interface DistributionRow {
  status?: string;
  severity?: string;
  category?: string;
  count: number;
}

interface StatsResponse {
  total: number;
  byStatus: DistributionRow[];
  bySeverity: DistributionRow[];
  byCategory: DistributionRow[];
}

interface DiagnosticProblem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  severity: string;
  category: string;
  frontend_url: string | null;
  backend_url: string | null;
  error_message: string | null;
  steps_to_reproduce: string | null;
  fix_notes: string | null;
  tested_by: string | null;
  tested_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ProblemsResponse {
  problems: DiagnosticProblem[];
  total: number;
  limit: number;
  offset: number;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";
const API = `${API_BASE}/diagnostic`;
// Server fetch size stays at 100 so search scope is unchanged; only the
// rendered slice is paginated so the page never becomes thousands of pixels.
const PAGE_SIZE = 100;
const DISPLAY_PAGE_SIZE = 10;
const POLL_INTERVAL_MS = 15_000;
const SOURCE_LABELS: Record<EventSource, string> = {
  frontend: "مرورگر / فرانت‌اند",
  backend: "بک‌اند",
  process: "فرآیند سرور",
};
const CHECK_LABELS: Record<string, string> = {
  database: "پایگاه داده",
  backend: "بک‌اند",
  frontend: "فرانت‌اند",
  storage: "فضای ذخیره‌سازی",
  cache: "حافظه موقت",
};

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("fa-IR");
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    ok: "سالم",
    healthy: "سالم",
    open: "باز",
    in_progress: "در حال بررسی",
    fixed: "رفع‌شده",
    closed: "بسته",
    critical: "بحرانی",
    high: "زیاد",
    medium: "متوسط",
    low: "کم",
  };
  return labels[status] || status;
}

function statusClass(status: string): string {
  if (["ok", "healthy", "fixed", "closed"].includes(status)) return "text-green-700 bg-green-500/10 border-green-500/30";
  if (["critical", "high", "error", "open"].includes(status)) return "text-destructive bg-destructive/10 border-destructive/30";
  return "text-amber-700 bg-amber-500/10 border-amber-500/30";
}

// One section on screen at a time (same tab pattern as site settings) so an
// admin never scrolls through health checks to reach the error log.
type DiagnosticsTab = "overview" | "problems" | "events";

const DIAGNOSTICS_TABS: Array<{ key: DiagnosticsTab; label: string; hint: string; icon: LucideIcon }> = [
  { key: "overview", label: "خلاصه وضعیت", hint: "سلامت سایت و آمار کلی مشکلات؛ از همین‌جا شروع کنید.", icon: Gauge },
  { key: "problems", label: "مشکلات ثبت‌شده", hint: "مشکلاتی که برای پیگیری ثبت شده‌اند؛ روی هرکدام بزنید تا جزئیاتش باز شود.", icon: TriangleAlert },
  { key: "events", label: "رخدادهای خطا", hint: "خطاهای زندهٔ مرورگر و سرور؛ با جستجو یا انتخاب منبع، موردتان را پیدا کنید.", icon: Activity },
];

const PROBLEM_STATUS_FILTERS = [
  { value: "all", label: "همه" },
  { value: "open", label: "باز" },
  { value: "in_progress", label: "در حال بررسی" },
  { value: "fixed", label: "رفع‌شده" },
  { value: "closed", label: "بسته" },
] as const;

const SOURCE_FILTERS: Array<{ value: EventSource | "all"; label: string }> = [
  { value: "all", label: "همهٔ منابع" },
  { value: "frontend", label: "مرورگر / فرانت‌اند" },
  { value: "backend", label: "بک‌اند" },
  { value: "process", label: "فرآیند سرور" },
];

function chipClass(active: boolean): string {
  return cn(
    "inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 font-body text-xs font-bold transition-colors",
    active
      ? "border-primary bg-primary text-primary-foreground"
      : "border-secondary/60 bg-card text-muted-foreground hover:border-primary/60 hover:text-primary",
  );
}

function DisplayPager({
  page,
  totalPages,
  rangeLabel,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  rangeLabel: string;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={page <= 0}
        onClick={() => onPageChange(Math.max(0, page - 1))}
      >
        قبلی
      </Button>
      <span className="text-xs text-muted-foreground">
        صفحهٔ {(page + 1).toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")} · {rangeLabel}
      </span>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={page >= totalPages - 1}
        onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
      >
        بعدی
      </Button>
    </div>
  );
}

export default function DiagnosticsPage() {
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [source, setSource] = useState<EventSource | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [problems, setProblems] = useState<DiagnosticProblem[]>([]);
  const [problemsTotal, setProblemsTotal] = useState(0);
  const [activeTab, setActiveTab] = useState<DiagnosticsTab>("overview");
  const [expandedProblemId, setExpandedProblemId] = useState<string | null>(null);
  const [problemSearch, setProblemSearch] = useState("");
  const [problemStatus, setProblemStatus] = useState<(typeof PROBLEM_STATUS_FILTERS)[number]["value"]>("all");
  const [eventsDisplayPage, setEventsDisplayPage] = useState(0);
  const [problemsDisplayPage, setProblemsDisplayPage] = useState(0);

  const fetchEvents = useCallback(
    async (signal?: AbortSignal, showLoading = false) => {
      if (showLoading) setLoading(true);
      setRefreshing(true);
      setLoadError("");
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
        if (source !== "all") params.set("source", source);
        const response = await fetch(`${API}/events?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
          signal,
        });
        if (!response.ok) throw new Error("دریافت رخدادهای خطا ناموفق بود.");
        const data = (await response.json()) as EventsResponse;
        setEvents(Array.isArray(data.events) ? data.events : []);
        setTotal(typeof data.total === "number" ? data.total : 0);
        setLastUpdated(new Date().toISOString());
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "خطای نامشخص هنگام دریافت رخدادها");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [offset, source],
  );

  const fetchSummary = useCallback(async (signal?: AbortSignal) => {
    setSummaryError("");
    try {
      const [healthResponse, statsResponse, problemsResponse] = await Promise.all([
        fetch(`${API}/health`, { cache: "no-store", credentials: "include", signal }),
        fetch(`${API}/stats`, { cache: "no-store", credentials: "include", signal }),
        fetch(`${API}/problems?limit=100&offset=0`, { cache: "no-store", credentials: "include", signal }),
      ]);
      if (!healthResponse.ok || !statsResponse.ok || !problemsResponse.ok) {
        throw new Error("دریافت وضعیت سلامت یا آمار مشکلات ناموفق بود.");
      }
      const [healthData, statsData, problemsData] = await Promise.all([
        healthResponse.json() as Promise<HealthResponse>,
        statsResponse.json() as Promise<StatsResponse>,
        problemsResponse.json() as Promise<ProblemsResponse>,
      ]);
      setHealth(healthData);
      setStats(statsData);
      setProblems(Array.isArray(problemsData.problems) ? problemsData.problems : []);
      setProblemsTotal(typeof problemsData.total === "number" ? problemsData.total : 0);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSummaryError(error instanceof Error ? error.message : "خطای نامشخص هنگام دریافت وضعیت سیستم");
    }
  }, []);

  useEffect(() => {
    let inFlight = false;
    let firstLoad = true;
    let currentController: AbortController | null = null;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      currentController = new AbortController();
      try {
        await Promise.all([
          fetchEvents(currentController.signal, firstLoad),
          fetchSummary(currentController.signal),
        ]);
        firstLoad = false;
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      currentController?.abort();
    };
  }, [fetchEvents, fetchSummary]);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return events;
    return events.filter((event) =>
      [
        event.message,
        event.errorType || "",
        event.kind,
        event.route || "",
        event.requestId || "",
        event.stack || "",
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [events, search]);

  const filteredProblems = useMemo(() => {
    const query = problemSearch.trim().toLocaleLowerCase();
    return problems.filter((problem) => {
      if (problemStatus !== "all" && problem.status !== problemStatus) return false;
      if (!query) return true;
      return [
        problem.title,
        problem.description || "",
        problem.error_message || "",
        problem.category,
        problem.fix_notes || "",
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query);
    });
  }, [problems, problemSearch, problemStatus]);

  const occurrenceCount = events.reduce((sum, event) => sum + event.occurrences, 0);
  const healthEntries = health ? Object.entries(health.checks) : [];
  const healthyChecks = healthEntries.filter(([, check]) => check.status === "ok").length;
  const openProblems = problems.filter((problem) => !["fixed", "closed"].includes(problem.status)).length;

  const eventsTotalPages = Math.max(1, Math.ceil(filteredEvents.length / DISPLAY_PAGE_SIZE));
  const safeEventsPage = Math.min(eventsDisplayPage, eventsTotalPages - 1);
  const visibleEvents = filteredEvents.slice(
    safeEventsPage * DISPLAY_PAGE_SIZE,
    safeEventsPage * DISPLAY_PAGE_SIZE + DISPLAY_PAGE_SIZE,
  );

  const problemsTotalPages = Math.max(1, Math.ceil(filteredProblems.length / DISPLAY_PAGE_SIZE));
  const safeProblemsPage = Math.min(problemsDisplayPage, problemsTotalPages - 1);
  const visibleProblems = filteredProblems.slice(
    safeProblemsPage * DISPLAY_PAGE_SIZE,
    safeProblemsPage * DISPLAY_PAGE_SIZE + DISPLAY_PAGE_SIZE,
  );

  const refreshAll = useCallback(() => {
    void Promise.all([fetchEvents(undefined, true), fetchSummary()]);
  }, [fetchEvents, fetchSummary]);

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-xl font-black text-foreground">تشخیص مشکلات</h1>
          <p className="mt-1 font-body text-xs leading-6 text-muted-foreground">
            سلامت سایت و خطاهای ثبت‌شده را اینجا می‌بینید. برای دیدن جزئیات هر مورد، روی آن بزنید؛
            لازم نیست کل صفحه را اسکرول کنید.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-green/30 bg-green/10 px-3 py-1.5 text-xs text-green-foreground">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green" aria-hidden="true" />
            به‌روزرسانی خودکار هر ۱۵ ثانیه
          </span>
          <Button type="button" variant="outline" className="min-h-11" onClick={refreshAll} disabled={refreshing}>
            <RefreshCw className={cn("ml-2 h-4 w-4", refreshing && "animate-spin")} aria-hidden="true" />
            بازخوانی
          </Button>
        </div>
      </div>

      {(loadError || summaryError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3" role="alert">
          <p className="font-body text-xs text-destructive">{loadError || summaryError}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={refreshAll} disabled={refreshing}>
            تلاش دوباره
          </Button>
        </div>
      )}

      {/* Section tabs: summary, tracked problems, and the live error log are
          kept apart so each fits on about one screen. */}
      <div className="sticky top-16 z-20 -mx-1 bg-background/95 px-1 py-3 backdrop-blur">
        <div role="tablist" aria-label="بخش‌های تشخیص مشکلات" className="flex flex-wrap gap-2">
          {DIAGNOSTICS_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            const badge =
              tab.key === "problems"
                ? problemsTotal
                : tab.key === "events"
                  ? total
                  : null;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 font-body text-xs font-bold transition-colors",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-secondary/60 bg-card text-muted-foreground hover:border-primary/60 hover:text-primary",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {tab.label}
                {badge !== null && badge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold",
                      selected ? "bg-primary-foreground/20 text-primary-foreground" : "bg-primary/10 text-primary",
                    )}
                  >
                    {badge.toLocaleString("fa-IR")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 font-body text-xs text-muted-foreground">
          {DIAGNOSTICS_TABS.find((tab) => tab.key === activeTab)?.hint}
        </p>
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>وضعیت سایت</span>
                <Server className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className={cn("mt-2 inline-flex rounded-full border px-2.5 py-1 text-sm font-bold", statusClass(health?.status || "unknown"))}>
                {health ? statusLabel(health.status) : "در انتظار"}
              </p>
              <p className="mt-2 font-body text-xs text-muted-foreground">
                {healthyChecks} از {healthEntries.length || "—"} بررسی سالم است
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>مشکلات باز</span>
                <TriangleAlert className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold">
                {openProblems.toLocaleString("fa-IR")}
                <span className="mr-1 text-sm font-normal text-muted-foreground">
                  از {problemsTotal.toLocaleString("fa-IR")} مشکل ثبت‌شده
                </span>
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("problems")}
                className="mt-2 font-body text-xs font-bold text-primary underline-offset-4 hover:underline"
              >
                دیدن مشکلات
              </button>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>خطاهای یکتا</span>
                <Activity className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold">{total.toLocaleString("fa-IR")}</p>
              <p className="mt-2 font-body text-xs text-muted-foreground">
                در بازهٔ دریافت‌شده {occurrenceCount.toLocaleString("fa-IR")} بار رخ داده‌اند
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>پایگاه داده</span>
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className={cn("mt-2 inline-flex rounded-full border px-2.5 py-1 text-sm font-bold", statusClass(health?.checks.database?.status || "unknown"))}>
                {health?.checks.database ? statusLabel(health.checks.database.status) : "در انتظار"}
              </p>
              <p className="mt-2 font-body text-xs text-muted-foreground">
                {health?.checks.database?.message || "وضعیت هنوز دریافت نشده است"}
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold">وضعیت سرویس‌ها</h2>
                <CheckCircle2 className="h-5 w-5 text-green-600" aria-hidden="true" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {healthEntries.length === 0 ? (
                  <p className="font-body text-xs text-muted-foreground">در انتظار دریافت وضعیت سلامت…</p>
                ) : (
                  healthEntries.map(([name, check]) => (
                    <div key={name} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                      <div className="min-w-0">
                        <p className="font-medium">{CHECK_LABELS[name] || name}</p>
                        <p className="truncate font-body text-xs text-muted-foreground">{check.message || "—"}</p>
                      </div>
                      <span className={cn("shrink-0 rounded-full border px-2 py-1 text-xs", statusClass(check.status))}>
                        {statusLabel(check.status)}
                        {typeof check.latency_ms === "number" ? ` · ${check.latency_ms}ms` : ""}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="self-start p-5">
              <h2 className="mb-4 font-semibold">آمار مشکلات</h2>
              <div className="space-y-3">
                {stats?.byStatus?.length ? (
                  stats.byStatus.map((row) => (
                    <div key={`status-${row.status}`} className="flex items-center justify-between font-body text-sm">
                      <span>{statusLabel(row.status || "نامشخص")}</span>
                      <b>{row.count.toLocaleString("fa-IR")}</b>
                    </div>
                  ))
                ) : (
                  <p className="font-body text-xs text-muted-foreground">آماری ثبت نشده است.</p>
                )}
              </div>
              {stats?.bySeverity?.length ? (
                <div className="mt-5 border-t pt-4">
                  <p className="mb-3 font-body text-xs text-muted-foreground">بر اساس شدت</p>
                  <div className="flex flex-wrap gap-2">
                    {stats.bySeverity.map((row) => (
                      <span key={`severity-${row.severity}`} className={cn("rounded-full border px-2.5 py-1 text-xs", statusClass(row.severity || "unknown"))}>
                        {statusLabel(row.severity || "نامشخص")}: {row.count.toLocaleString("fa-IR")}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              {stats?.byCategory?.length ? (
                <div className="mt-5 border-t pt-4">
                  <p className="mb-3 font-body text-xs text-muted-foreground">بر اساس دسته</p>
                  <div className="space-y-2">
                    {stats.byCategory.map((row) => (
                      <div key={`category-${row.category}`} className="flex items-center justify-between font-body text-sm">
                        <span className="truncate">{row.category || "نامشخص"}</span>
                        <b>{row.count.toLocaleString("fa-IR")}</b>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </Card>
          </div>
        </div>
      )}

      {activeTab === "problems" && (
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">مشکلات ثبت‌شده</h2>
              <p className="mt-1 font-body text-xs text-muted-foreground">
                مشکلات دستی و مواردی که برای پیگیری ثبت شده‌اند؛ روی هر مورد بزنید تا جزئیاتش را ببینید.
              </p>
            </div>
            <TriangleAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          </div>

          <div className="mb-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 font-body text-xs text-muted-foreground">
              جست‌وجو در عنوان، شرح و پیام خطا
              <Input
                value={problemSearch}
                onChange={(event) => {
                  setProblemSearch(event.target.value);
                  setProblemsDisplayPage(0);
                }}
                placeholder="عبارت جست‌وجو…"
              />
            </label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="فیلتر بر اساس وضعیت مشکل">
              {PROBLEM_STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={problemStatus === filter.value}
                  onClick={() => {
                    setProblemStatus(filter.value);
                    setProblemsDisplayPage(0);
                  }}
                  className={cn(chipClass(problemStatus === filter.value), "shrink-0")}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <p className="font-body text-xs text-muted-foreground" role="status">
              {filteredProblems.length.toLocaleString("fa-IR")} مشکل از {problemsTotal.toLocaleString("fa-IR")} مشکل ثبت‌شده
              {problemsTotal > problems.length && " (فقط جدیدترین ۱۰۰ مشکل دریافت شده است)"}
            </p>
          </div>

          {problems.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center font-body text-sm text-muted-foreground">
              مشکل ثبت‌شده‌ای وجود ندارد.
            </p>
          ) : filteredProblems.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center font-body text-sm text-muted-foreground">
              مشکلی مطابق جست‌وجو یا فیلتر پیدا نشد.
            </p>
          ) : (
            <>
              <div className="space-y-3">
                {visibleProblems.map((problem) => {
                  const expanded = expandedProblemId === problem.id;
                  return (
                    <div key={problem.id} className="rounded-xl border border-secondary/60 bg-background/50">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`جزئیات مشکل ${problem.title}`}
                        onClick={() => setExpandedProblemId(expanded ? null : problem.id)}
                        className="flex min-h-11 w-full items-start gap-3 p-3 text-start sm:p-4"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block break-words font-body text-sm font-medium leading-6">{problem.title}</span>
                          <span className="mt-0.5 block font-body text-[11px] leading-5 text-muted-foreground">
                            {problem.category} · به‌روزرسانی: {formatDate(problem.updated_at)}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-wrap gap-2">
                          <span className={cn("rounded-full border px-2.5 py-1 text-xs", statusClass(problem.status))}>
                            {statusLabel(problem.status)}
                          </span>
                          <span className={cn("rounded-full border px-2.5 py-1 text-xs", statusClass(problem.severity))}>
                            {statusLabel(problem.severity)}
                          </span>
                        </span>
                        <ChevronDown
                          className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")}
                          aria-hidden="true"
                        />
                      </button>
                      {expanded && (
                        <div className="space-y-3 border-t border-secondary/60 p-4 text-sm">
                          {problem.description ? <p>{problem.description}</p> : null}
                          {problem.error_message ? (
                            <p>
                              <b>پیام خطا:</b> <span className="break-words">{problem.error_message}</span>
                            </p>
                          ) : null}
                          {problem.steps_to_reproduce ? (
                            <div>
                              <p className="mb-1.5 font-body text-xs font-bold text-muted-foreground">مراحل بازتولید مشکل</p>
                              <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 font-body text-sm">
                                {problem.steps_to_reproduce}
                              </p>
                            </div>
                          ) : null}
                          {problem.frontend_url || problem.backend_url ? (
                            <div className="flex flex-wrap gap-x-6 gap-y-2 font-body text-xs">
                              {problem.frontend_url ? (
                                <span>
                                  <span className="text-muted-foreground">لینک فرانت‌اند: </span>
                                  <a href={problem.frontend_url} target="_blank" rel="noreferrer" dir="ltr" className="break-all font-mono text-primary underline-offset-4 hover:underline">
                                    {problem.frontend_url}
                                  </a>
                                </span>
                              ) : null}
                              {problem.backend_url ? (
                                <span>
                                  <span className="text-muted-foreground">لینک بک‌اند: </span>
                                  <a href={problem.backend_url} target="_blank" rel="noreferrer" dir="ltr" className="break-all font-mono text-primary underline-offset-4 hover:underline">
                                    {problem.backend_url}
                                  </a>
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                          {problem.fix_notes ? (
                            <p>
                              <b>یادداشت رفع:</b> <span className="break-words">{problem.fix_notes}</span>
                            </p>
                          ) : null}
                          {problem.tested_by ? (
                            <p className="font-body text-xs text-muted-foreground">
                              بررسی‌شده توسط {problem.tested_by}
                              {problem.tested_at ? ` در ${formatDate(problem.tested_at)}` : ""}
                            </p>
                          ) : null}
                          <p className="flex items-center gap-1.5 font-body text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            ثبت‌شده در {formatDate(problem.created_at)}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <DisplayPager
                page={safeProblemsPage}
                totalPages={problemsTotalPages}
                rangeLabel={`نمایش ${
                  filteredProblems.length === 0
                    ? "۰"
                    : `${(safeProblemsPage * DISPLAY_PAGE_SIZE + 1).toLocaleString("fa-IR")}–${Math.min(
                        safeProblemsPage * DISPLAY_PAGE_SIZE + visibleProblems.length,
                        filteredProblems.length,
                      ).toLocaleString("fa-IR")}`
                } از ${filteredProblems.length.toLocaleString("fa-IR")} مشکل`}
                onPageChange={setProblemsDisplayPage}
              />
            </>
          )}
        </Card>
      )}

      {activeTab === "events" && (
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-semibold">رخدادهای خطا</h2>
              <p className="mt-1 font-body text-xs text-muted-foreground">خطاهای مرورگر، بک‌اند و فرآیند سرور</p>
            </div>
            <p className="flex items-center gap-1.5 font-body text-xs text-muted-foreground" role="status">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              آخرین همگام‌سازی: {lastUpdated ? formatDate(lastUpdated) : "در انتظار دریافت…"}
              {refreshing && !loading ? " · در حال به‌روزرسانی…" : ""}
            </p>
          </div>

          <div className="mb-4 flex flex-col gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="فیلتر بر اساس منبع رخداد">
              {SOURCE_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={source === filter.value}
                  onClick={() => {
                    setOffset(0);
                    setSource(filter.value);
                    setEventsDisplayPage(0);
                  }}
                  className={cn(chipClass(source === filter.value), "shrink-0")}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5 font-body text-xs text-muted-foreground">
              جست‌وجو در پیام، مسیر، نوع خطا و جزئیات فنی
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setEventsDisplayPage(0);
                }}
                placeholder="عبارت جست‌وجو…"
              />
            </label>
            <p className="font-body text-xs text-muted-foreground" role="status">
              {total.toLocaleString("fa-IR")} رخداد یکتا در کل
              {search.trim() ? ` · ${filteredEvents.length.toLocaleString("fa-IR")} مورد در بازهٔ دریافت‌شده مطابق جست‌وجو است` : ""}
            </p>
          </div>

          {loading && events.length === 0 ? (
            <div className="flex items-center justify-center gap-3 rounded-lg border p-10 font-body text-sm text-muted-foreground" role="status" aria-busy="true">
              <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
              در حال دریافت رخدادها…
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-10 text-center">
              <Activity className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
              <p className="font-body text-sm font-medium">
                {search ? "رخدادی مطابق جست‌وجو پیدا نشد." : "هنوز رخداد خطایی ثبت نشده است."}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {visibleEvents.map((event) => {
                  const expanded = expandedEventId === event.id;
                  return (
                    <div key={event.id} className="rounded-xl border border-secondary/60 bg-background/50">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`جزئیات فنی رخداد: ${event.message}`}
                        onClick={() => setExpandedEventId(expanded ? null : event.id)}
                        className="flex min-h-11 w-full items-start gap-3 p-3 text-start sm:p-4"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full border border-secondary px-2 py-0.5 font-body text-[11px]">
                              {SOURCE_LABELS[event.source] || event.source}
                            </span>
                            <span className="rounded-full bg-secondary/60 px-2 py-0.5 font-mono text-[11px]" dir="ltr">
                              {event.kind}
                            </span>
                            {event.statusCode !== null && (
                              <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-body text-[11px] text-destructive">
                                HTTP {event.statusCode}
                              </span>
                            )}
                            {event.occurrences > 1 && (
                              <span className="rounded-full bg-primary/10 px-2 py-0.5 font-body text-[11px] text-primary">
                                تکرار: {event.occurrences.toLocaleString("fa-IR")} بار
                              </span>
                            )}
                          </span>
                          <span className="mt-1.5 line-clamp-2 break-words font-body text-sm font-semibold leading-6 text-foreground">
                            {event.message}
                          </span>
                          <span className="mt-0.5 block truncate font-body text-[11px] leading-5 text-muted-foreground">
                            {event.route ? <span>مسیر: <bdi dir="ltr">{event.method ? `${event.method} ` : ""}{event.route}</bdi> · </span> : null}
                            آخرین وقوع: {formatDate(event.lastSeenAt)}
                          </span>
                        </span>
                        <ChevronDown
                          className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")}
                          aria-hidden="true"
                        />
                      </button>
                      {expanded && (
                        <div className="space-y-3 border-t border-secondary/60 p-4">
                          <div className="grid gap-x-6 gap-y-2 font-body text-xs text-muted-foreground sm:grid-cols-2">
                            {event.errorType ? (
                              <p>نوع خطا: <bdi className="text-foreground">{event.errorType}</bdi></p>
                            ) : null}
                            {event.route ? (
                              <p>مسیر: <bdi dir="ltr" className="text-foreground">{event.method ? `${event.method} ` : ""}{event.route}</bdi></p>
                            ) : null}
                            {event.requestId ? (
                              <p>شناسهٔ درخواست: <bdi dir="ltr" className="text-foreground">{event.requestId}</bdi></p>
                            ) : null}
                            <p>تعداد وقوع: <span className="text-foreground">{event.occurrences.toLocaleString("fa-IR")} بار</span></p>
                            <p>اولین وقوع: <span className="text-foreground">{formatDate(event.firstSeenAt)}</span></p>
                            <p>آخرین وقوع: <span className="text-foreground">{formatDate(event.lastSeenAt)}</span></p>
                          </div>
                          {event.stack ? (
                            <div>
                              <p className="mb-1.5 font-body text-xs font-bold text-muted-foreground">جزئیات فنی (stack)</p>
                              <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 font-mono text-xs" dir="ltr">
                                {event.stack}
                              </pre>
                            </div>
                          ) : null}
                          {event.userAgent ? (
                            <p className="break-words font-body text-xs text-muted-foreground">
                              <span className="font-medium">مرورگر:</span> <bdi dir="ltr">{event.userAgent}</bdi>
                            </p>
                          ) : null}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <DisplayPager
                page={safeEventsPage}
                totalPages={eventsTotalPages}
                rangeLabel={`نمایش ${
                  filteredEvents.length === 0
                    ? "۰"
                    : `${(safeEventsPage * DISPLAY_PAGE_SIZE + 1).toLocaleString("fa-IR")}–${Math.min(
                        safeEventsPage * DISPLAY_PAGE_SIZE + visibleEvents.length,
                        filteredEvents.length,
                      ).toLocaleString("fa-IR")}`
                } از ${filteredEvents.length.toLocaleString("fa-IR")} رخداد این بازه`}
                onPageChange={setEventsDisplayPage}
              />
            </>
          )}

          {total > PAGE_SIZE && (
            <div className="mt-6 border-t border-secondary/60 pt-4">
              <p className="mb-3 font-body text-xs text-muted-foreground">
                رخدادهای قدیمی‌تر در بازه‌های قبلی سرور هستند؛ هر بار {PAGE_SIZE.toLocaleString("fa-IR")} رخداد دریافت می‌شود.
              </p>
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={offset === 0 || loading}
                  onClick={() => {
                    setOffset((value) => Math.max(0, value - PAGE_SIZE));
                    setEventsDisplayPage(0);
                  }}
                >
                  جدیدتر
                </Button>
                <span className="font-body text-xs text-muted-foreground">
                  {total === 0
                    ? "۰"
                    : `${(offset + 1).toLocaleString("fa-IR")}–${Math.min(offset + events.length, total).toLocaleString("fa-IR")}`}
                  {" "}از {total.toLocaleString("fa-IR")}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={offset + PAGE_SIZE >= total || loading}
                  onClick={() => {
                    setOffset((value) => value + PAGE_SIZE);
                    setEventsDisplayPage(0);
                  }}
                >
                  قدیمی‌تر
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
