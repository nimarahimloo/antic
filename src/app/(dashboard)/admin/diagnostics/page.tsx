"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, AlertCircle, CheckCircle2, Clock, Database, RefreshCw, Server, TriangleAlert } from "lucide-react";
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
const PAGE_SIZE = 100;
const POLL_INTERVAL_MS = 15_000;
const SOURCE_LABELS: Record<EventSource, string> = {
  frontend: "مرورگر / فرانت‌اند",
  backend: "بک‌اند",
  process: "فرآیند سرور",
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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [problems, setProblems] = useState<DiagnosticProblem[]>([]);
  const [problemsTotal, setProblemsTotal] = useState(0);

  const fetchEvents = useCallback(async (signal?: AbortSignal, showLoading = false) => {
    if (showLoading) setLoading(true);
    setRefreshing(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (source !== "all") params.set("source", source);
      const response = await fetch(`${API}/events?${params.toString()}`, {
        cache: "no-store",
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
  }, [offset, source]);

  const fetchSummary = useCallback(async (signal?: AbortSignal) => {
    setSummaryError("");
    try {
      const [healthResponse, statsResponse, problemsResponse] = await Promise.all([
        fetch(`${API}/health`, { cache: "no-store", signal }),
        fetch(`${API}/stats`, { cache: "no-store", signal }),
        fetch(`${API}/problems?limit=100&offset=0`, { cache: "no-store", signal }),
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
    return events.filter((event) => [
      event.message,
      event.errorType || "",
      event.kind,
      event.route || "",
      event.requestId || "",
      event.stack || "",
    ].join(" ").toLocaleLowerCase().includes(query));
  }, [events, search]);

  const occurrenceCount = events.reduce((sum, event) => sum + event.occurrences, 0);
  const healthEntries = health ? Object.entries(health.checks) : [];
  const healthyChecks = healthEntries.filter(([, check]) => check.status === "ok").length;
  const openProblems = problems.filter((problem) => !["fixed", "closed"].includes(problem.status)).length;

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">خطایابی خودکار</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            وضعیت سلامت سیستم، مشکلات ثبت‌شده و رخدادهای runtime را یکجا بررسی کنید.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-green/30 bg-green/10 px-3 py-1.5 text-xs text-green-foreground">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green" />
            به‌روزرسانی خودکار هر ۱۵ ثانیه
          </span>
          <Button type="button" variant="outline" onClick={() => void Promise.all([fetchEvents(undefined, true), fetchSummary()])} disabled={refreshing}>
            <RefreshCw className={cn("ml-2 h-4 w-4", refreshing && "animate-spin")} />
            بازخوانی
          </Button>
        </div>
      </div>

      {(loadError || summaryError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
          <p className="text-sm text-destructive">{loadError || summaryError}</p>
          <Button type="button" variant="outline" onClick={() => void Promise.all([fetchEvents(undefined, true), fetchSummary()])} disabled={refreshing}>
            تلاش دوباره
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>وضعیت سیستم</span><Server className="h-4 w-4" /></div>
          <p className={cn("mt-2 inline-flex rounded-full border px-2.5 py-1 text-sm font-bold", statusClass(health?.status || "unknown"))}>{health ? statusLabel(health.status) : "در انتظار"}</p>
          <p className="mt-2 text-xs text-muted-foreground">{healthyChecks} از {healthEntries.length || "—"} بررسی سالم</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>مشکلات ثبت‌شده</span><TriangleAlert className="h-4 w-4" /></div>
          <p className="mt-2 text-2xl font-bold">{problemsTotal.toLocaleString("fa-IR")}</p>
          <p className="mt-2 text-xs text-muted-foreground">{openProblems.toLocaleString("fa-IR")} مورد باز یا در حال بررسی</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>رخدادهای یکتا</span><Activity className="h-4 w-4" /></div>
          <p className="mt-2 text-2xl font-bold">{events.length.toLocaleString("fa-IR")}</p>
          <p className="mt-2 text-xs text-muted-foreground">{occurrenceCount.toLocaleString("fa-IR")} بار وقوع در این صفحه</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>پایگاه داده</span><Database className="h-4 w-4" /></div>
          <p className={cn("mt-2 inline-flex rounded-full border px-2.5 py-1 text-sm font-bold", statusClass(health?.checks.database?.status || "unknown"))}>{health?.checks.database ? statusLabel(health.checks.database.status) : "در انتظار"}</p>
          <p className="mt-2 text-xs text-muted-foreground">{health?.checks.database?.message || "وضعیت هنوز دریافت نشده است"}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">وضعیت سرویس‌ها</h2><CheckCircle2 className="h-5 w-5 text-green-600" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {healthEntries.length === 0 ? <p className="text-sm text-muted-foreground">در انتظار دریافت وضعیت سلامت…</p> : healthEntries.map(([name, check]) => (
              <div key={name} className="flex items-center justify-between rounded-lg border p-3">
                <div><p className="font-medium">{name}</p><p className="text-xs text-muted-foreground">{check.message || "—"}</p></div>
                <span className={cn("rounded-full border px-2 py-1 text-xs", statusClass(check.status))}>{statusLabel(check.status)}{typeof check.latency_ms === "number" ? ` · ${check.latency_ms}ms` : ""}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-semibold">آمار مشکلات</h2>
          <div className="space-y-3">
            {stats?.byStatus?.length ? stats.byStatus.map((row) => <div key={`status-${row.status}`} className="flex items-center justify-between text-sm"><span>{statusLabel(row.status || "نامشخص")}</span><b>{row.count.toLocaleString("fa-IR")}</b></div>) : <p className="text-sm text-muted-foreground">آماری ثبت نشده است.</p>}
          </div>
          {stats?.bySeverity?.length ? <div className="mt-5 border-t pt-4"><p className="mb-3 text-xs text-muted-foreground">بر اساس شدت</p><div className="flex flex-wrap gap-2">{stats.bySeverity.map((row) => <span key={`severity-${row.severity}`} className={cn("rounded-full border px-2.5 py-1 text-xs", statusClass(row.severity || "unknown"))}>{statusLabel(row.severity || "نامشخص")}: {row.count.toLocaleString("fa-IR")}</span>)}</div></div> : null}
        </Card>
      </div>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">مشکلات ثبت‌شده</h2><p className="mt-1 text-xs text-muted-foreground">مشکلات دستی و مواردی که برای پیگیری ثبت شده‌اند</p></div><TriangleAlert className="h-5 w-5 text-amber-600" /></div>
        {problems.length === 0 ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">مشکل ثبت‌شده‌ای وجود ندارد.</p> : <div className="space-y-3">{problems.map((problem) => <details key={problem.id} className="rounded-lg border p-4"><summary className="cursor-pointer list-none"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-medium">{problem.title}</h3><p className="mt-1 text-xs text-muted-foreground">{problem.category} · {formatDate(problem.updated_at)}</p></div><div className="flex gap-2"><span className={cn("rounded-full border px-2.5 py-1 text-xs", statusClass(problem.status))}>{statusLabel(problem.status)}</span><span className={cn("rounded-full border px-2.5 py-1 text-xs", statusClass(problem.severity))}>{statusLabel(problem.severity)}</span></div></div></summary><div className="mt-4 space-y-2 border-t pt-3 text-sm">{problem.description && <p>{problem.description}</p>}{problem.error_message && <p><b>خطا:</b> {problem.error_message}</p>}{problem.fix_notes && <p><b>یادداشت رفع:</b> {problem.fix_notes}</p>}{problem.tested_by && <p className="text-xs text-muted-foreground">بررسی‌شده توسط {problem.tested_by}{problem.tested_at ? ` در ${problem.tested_at}` : ""}</p>}</div></details>)}</div>}
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end"><div className="flex-1"><h2 className="font-semibold">رخدادهای runtime</h2><p className="mt-1 text-xs text-muted-foreground">خطاهای مرورگر، backend و فرآیند سرور</p></div><p className="text-xs text-muted-foreground">آخرین همگام‌سازی: {lastUpdated ? formatDate(lastUpdated) : "در انتظار دریافت…"}</p></div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end"><label className="flex flex-col gap-1 text-xs text-muted-foreground">منبع رخداد<select className="h-10 min-w-56 rounded-md border border-input bg-background px-3 text-sm text-foreground" value={source} onChange={(event) => { setOffset(0); setSource(event.target.value as EventSource | "all"); }}><option value="all">همهٔ منابع</option><option value="frontend">مرورگر / فرانت‌اند</option><option value="backend">بک‌اند</option><option value="process">فرآیند سرور</option></select></label><label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">جست‌وجو در پیام، مسیر، نوع و stack<Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="عبارت جست‌وجو…" /></label><p className="pb-2 text-xs text-muted-foreground">{total.toLocaleString("fa-IR")} رخداد یکتا</p></div>
        <div className="space-y-3">
          {loading ? <div className="flex items-center justify-center gap-3 rounded-lg border p-10 text-muted-foreground"><RefreshCw className="h-5 w-5 animate-spin" /> در حال دریافت رخدادها…</div> : filteredEvents.length === 0 ? <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-10 text-center"><Activity className="h-10 w-10 text-muted-foreground" /><p className="font-medium">{search ? "رخدادی مطابق جست‌وجو پیدا نشد." : "هنوز رخداد runtime ثبت نشده است."}</p></div> : filteredEvents.map((event) => <div key={event.id} className="overflow-hidden rounded-lg border p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 space-y-2"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border px-2.5 py-1 text-xs">{SOURCE_LABELS[event.source] || event.source}</span><span className="rounded-full bg-secondary/60 px-2.5 py-1 font-mono text-xs">{event.kind}</span>{event.statusCode !== null && <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs text-destructive">HTTP {event.statusCode}</span>}{event.occurrences > 1 && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs">تکرار: {event.occurrences.toLocaleString("fa-IR")}</span>}</div><h3 className="break-words font-semibold text-foreground">{event.message}</h3><div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{event.errorType && <span>نوع: <bdi>{event.errorType}</bdi></span>}{event.route && <span>مسیر: <bdi dir="ltr">{event.method ? `${event.method} ` : ""}{event.route}</bdi></span>}{event.requestId && <span>شناسه درخواست: <bdi dir="ltr">{event.requestId}</bdi></span>}</div></div><div className="shrink-0 text-xs text-muted-foreground sm:text-left"><div>آخرین وقوع: {formatDate(event.lastSeenAt)}</div><div className="mt-1">اولین وقوع: {formatDate(event.firstSeenAt)}</div></div></div>{(event.stack || event.userAgent) && <details className="mt-4 border-t pt-3 text-sm" open={Boolean(expanded[event.id])} onToggle={(toggleEvent) => setExpanded((current) => ({ ...current, [event.id]: (toggleEvent.currentTarget as HTMLDetailsElement).open }))}><summary className="cursor-pointer select-none font-medium text-muted-foreground">جزئیات فنی</summary>{event.stack && <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 text-xs" dir="ltr">{event.stack}</pre>}{event.userAgent && <p className="mt-3 break-words text-xs text-muted-foreground"><span className="font-medium">مرورگر:</span> <bdi dir="ltr">{event.userAgent}</bdi></p>}</details>}</div>)}
        </div>
        <div className="mt-5 flex items-center justify-between"><Button type="button" variant="outline" disabled={offset === 0 || loading} onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))}>جدیدتر</Button><span className="text-xs text-muted-foreground">{total === 0 ? "۰" : `${(offset + 1).toLocaleString("fa-IR")}–${Math.min(offset + events.length, total).toLocaleString("fa-IR")}`} از {total.toLocaleString("fa-IR")}</span><Button type="button" variant="outline" disabled={offset + PAGE_SIZE >= total || loading} onClick={() => setOffset((value) => value + PAGE_SIZE)}>قدیمی‌تر</Button></div>
      </Card>

      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock className="h-4 w-4" />اطلاعات هر ۱۵ ثانیه به‌روزرسانی می‌شود.</div>
    </div>
  );
}
