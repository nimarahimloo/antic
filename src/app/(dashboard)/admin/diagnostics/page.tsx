"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, AlertCircle, Clock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type EventSource = "frontend" | "backend" | "process";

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

export default function DiagnosticsPage() {
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [source, setSource] = useState<EventSource | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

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

  useEffect(() => {
    let inFlight = false;
    let firstLoad = true;
    let currentController: AbortController | null = null;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      currentController = new AbortController();
      try {
        await fetchEvents(currentController.signal, firstLoad);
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
  }, [fetchEvents]);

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

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">خطایابی خودکار</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            رخدادهای runtime به‌صورت آنلاین ثبت می‌شوند؛ نیازی به افزودن دستی خطا نیست.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-green/30 bg-green/10 px-3 py-1.5 text-xs text-green-foreground">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green" />
            به‌روزرسانی خودکار هر ۱۵ ثانیه
          </span>
          <Button type="button" variant="outline" onClick={() => void fetchEvents(undefined, true)} disabled={refreshing}>
            <RefreshCw className={cn("ml-2 h-4 w-4", refreshing && "animate-spin")} />
            بازخوانی
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
          <p className="text-sm text-destructive">{loadError}</p>
          <Button type="button" variant="outline" onClick={() => void fetchEvents(undefined, true)} disabled={refreshing}>
            تلاش دوباره
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>رخدادهای یکتا (این صفحه)</span><Activity className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold">{events.length}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>تعداد وقوع (این صفحه)</span><AlertCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold">{occurrenceCount}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>آخرین همگام‌سازی</span><Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-sm font-medium">{lastUpdated ? formatDate(lastUpdated) : "در انتظار دریافت…"}</p>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          منبع رخداد
          <select
            className="h-10 min-w-56 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={source}
            onChange={(event) => { setOffset(0); setSource(event.target.value as EventSource | "all"); }}
          >
            <option value="all">همهٔ منابع</option>
            <option value="frontend">مرورگر / فرانت‌اند</option>
            <option value="backend">بک‌اند</option>
            <option value="process">فرآیند سرور</option>
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
          جست‌وجو در پیام، مسیر، نوع و stack
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="عبارت جست‌وجو…" />
        </label>
        <p className="pb-2 text-xs text-muted-foreground">{total.toLocaleString("fa-IR")} رخداد یکتا</p>
      </div>

      <div className="space-y-3">
        {loading ? (
          <Card className="flex items-center justify-center gap-3 p-10 text-muted-foreground">
            <RefreshCw className="h-5 w-5 animate-spin" /> در حال دریافت رخدادها…
          </Card>
        ) : filteredEvents.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 p-10 text-center">
            <Activity className="h-10 w-10 text-muted-foreground" />
            <p className="font-medium">{search ? "رخدادی مطابق جست‌وجو پیدا نشد." : "هنوز رخداد runtime ثبت نشده است."}</p>
            <p className="text-sm text-muted-foreground">با ثبت خطاهای مرورگر یا پاسخ‌های ناموفق سرور، رخدادها خودکار در اینجا نمایش داده می‌شوند.</p>
          </Card>
        ) : filteredEvents.map((event) => (
          <Card key={event.id} className="overflow-hidden p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border px-2.5 py-1 text-xs">{SOURCE_LABELS[event.source] || event.source}</span>
                  <span className="rounded-full bg-secondary/60 px-2.5 py-1 font-mono text-xs">{event.kind}</span>
                  {event.statusCode !== null && <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs text-destructive">HTTP {event.statusCode}</span>}
                  {event.occurrences > 1 && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs">تکرار: {event.occurrences.toLocaleString("fa-IR")}</span>}
                </div>
                <h2 className="break-words font-semibold text-foreground">{event.message}</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {event.errorType && <span>نوع: <bdi>{event.errorType}</bdi></span>}
                  {event.route && <span>مسیر: <bdi dir="ltr">{event.method ? `${event.method} ` : ""}{event.route}</bdi></span>}
                  {event.requestId && <span>شناسه درخواست: <bdi dir="ltr">{event.requestId}</bdi></span>}
                </div>
              </div>
              <div className="shrink-0 text-xs text-muted-foreground sm:text-left">
                <div>آخرین وقوع: {formatDate(event.lastSeenAt)}</div>
                <div className="mt-1">اولین وقوع: {formatDate(event.firstSeenAt)}</div>
              </div>
            </div>
            {(event.stack || event.userAgent) && (
              <details
                className="mt-4 border-t pt-3 text-sm"
                open={Boolean(expanded[event.id])}
                onToggle={(toggleEvent) => setExpanded((current) => ({ ...current, [event.id]: (toggleEvent.currentTarget as HTMLDetailsElement).open }))}
              >
                <summary className="cursor-pointer select-none font-medium text-muted-foreground">جزئیات فنی</summary>
                {event.stack && <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 text-xs" dir="ltr">{event.stack}</pre>}
                {event.userAgent && <p className="mt-3 break-words text-xs text-muted-foreground"><span className="font-medium">مرورگر:</span> <bdi dir="ltr">{event.userAgent}</bdi></p>}
              </details>
            )}
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" disabled={offset === 0 || loading} onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))}>جدیدتر</Button>
        <span className="text-xs text-muted-foreground">
          {total === 0 ? "۰" : `${(offset + 1).toLocaleString("fa-IR")}–${Math.min(offset + events.length, total).toLocaleString("fa-IR")}`} از {total.toLocaleString("fa-IR")}
        </span>
        <Button type="button" variant="outline" disabled={offset + PAGE_SIZE >= total || loading} onClick={() => setOffset((value) => value + PAGE_SIZE)}>قدیمی‌تر</Button>
      </div>
    </div>
  );
}
