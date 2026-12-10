"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { api } from "@/api";
import { apiErrorMessage } from "@/lib/apiError";
import { adminToasts } from "@/lib/adminToast";
import { cn } from "@/lib/utils";
import type {
  AIProviderId,
  AIProviderLiveModels,
  AIWorkspaceProvider,
} from "@/types/ai-workspace";

const inputCls =
  "min-h-11 w-full min-w-0 rounded-xl border border-secondary bg-background px-4 py-2.5 font-body text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary sm:text-sm";

function faNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("fa-IR")
    : "—";
}

function faDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("fa-IR");
}

interface ProviderUiState {
  apiKeyInput: string;
  accountIdInput: string;
  showKey: boolean;
  saving: boolean;
  fetching: boolean;
  toggling: boolean;
  confirmDelete: boolean;
  fetchError: string;
  live: AIProviderLiveModels | null;
  freeOnly: boolean;
}

function defaultUi(provider: AIWorkspaceProvider): ProviderUiState {
  return {
    apiKeyInput: "",
    accountIdInput: provider.accountId ?? "",
    showKey: false,
    saving: false,
    fetching: false,
    toggling: false,
    confirmDelete: false,
    fetchError: "",
    live: null,
    freeOnly: false,
  };
}

function statusBadge(provider: AIWorkspaceProvider): [string, string] {
  if (provider.configured) return ["متصل و آماده", "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"];
  if (provider.credentialSource === "panel" || provider.credentialSource === "env") {
    return provider.enabled === false
      ? ["غیرفعال", "bg-secondary/70 text-muted-foreground"]
      : ["کلید ثبت شده — آماده نیست", "bg-amber-500/10 text-amber-600 dark:text-amber-400"];
  }
  return ["تنظیم نشده", "bg-secondary/70 text-muted-foreground"];
}

function sourceLabel(provider: AIWorkspaceProvider): string {
  if (provider.credentialSource === "panel") return "کلید از پنل ثبت شده";
  if (provider.credentialSource === "env") return "کلید از سرور (.env)";
  return "بدون کلید";
}

export default function AdminModelConnectionsPage() {
  const [providers, setProviders] = useState<AIWorkspaceProvider[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [uiById, setUiById] = useState<Record<string, ProviderUiState>>({});

  const load = () => {
    setLoadError("");
    api.ai
      .providers()
      .then((result) => {
        const rows = Array.isArray(result.providers) ? result.providers : [];
        setProviders(rows);
        setUiById((prev) => {
          const next: Record<string, ProviderUiState> = {};
          for (const provider of rows) {
            next[provider.id] = prev[provider.id] ?? defaultUi(provider);
          }
          return next;
        });
      })
      .catch((err) => {
        setProviders([]);
        setLoadError(apiErrorMessage(err));
      });
  };

  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const readyCount = useMemo(
    () => (providers ?? []).filter((p) => p.configured).length,
    [providers],
  );

  function patch(id: AIProviderId, partial: Partial<ProviderUiState>) {
    setUiById((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? defaultUi({ id } as AIWorkspaceProvider)), ...partial },
    }));
  }

  function replaceProvider(updated: AIWorkspaceProvider | null | undefined) {
    if (!updated) return;
    setProviders((prev) =>
      (prev ?? []).map((p) => (p.id === updated.id ? { ...p, ...updated } : p)),
    );
  }

  async function fetchLive(
    provider: AIWorkspaceProvider,
    enteredKey: string,
    accountId?: string,
  ) {
    patch(provider.id, { fetching: true, fetchError: "" });
    try {
      const result = await api.ai.fetchProviderLiveModels(provider.id, {
        apiKey: enteredKey || undefined,
        accountId: accountId || undefined,
      });
      patch(provider.id, { live: result, fetching: false });
      adminToasts.success(
        `${faNumber(result.models.length)} مدل از ${provider.label} به‌صورت زنده دریافت شد`,
      );
      return result;
    } catch (err) {
      const message = apiErrorMessage(err);
      patch(provider.id, { fetching: false, fetchError: message });
      adminToasts.error(message);
      return null;
    }
  }

  async function handleSaveAndFetch(provider: AIWorkspaceProvider) {
    const ui = uiById[provider.id];
    const enteredKey = ui?.apiKeyInput.trim() ?? "";
    const accountId =
      provider.id === "cloudflare"
        ? (ui?.accountIdInput.trim() || provider.accountId || "")
        : undefined;

    if (provider.id === "cloudflare" && enteredKey && !accountId) {
      patch(provider.id, { fetchError: "برای Cloudflare واردکردن Account ID همراه کلید لازم است." });
      return;
    }

    if (enteredKey) {
      patch(provider.id, { saving: true, fetchError: "" });
      try {
        const saved = await api.ai.saveProviderCredential(provider.id, {
          apiKey: enteredKey,
          accountId,
          // Saving a fresh key from the primary action activates the provider;
          // it can be toggled off afterwards with the checkbox above.
          enabled: true,
        });
        replaceProvider(saved.provider);
        patch(provider.id, { saving: false, apiKeyInput: "" });
        adminToasts.success(`کلید ${provider.label} با موفقیت ذخیره شد`);
      } catch (err) {
        const message = apiErrorMessage(err);
        patch(provider.id, { saving: false, fetchError: message });
        adminToasts.error(message);
        return;
      }
    }

    await fetchLive(provider, enteredKey, accountId);
  }

  async function handleToggleEnabled(provider: AIWorkspaceProvider, enabled: boolean) {
    patch(provider.id, { toggling: true });
    try {
      const result = await api.ai.setProviderEnabled(provider.id, enabled);
      replaceProvider(result.provider);
      adminToasts.success(
        enabled ? `${provider.label} فعال شد` : `${provider.label} غیرفعال شد`,
      );
    } catch (err) {
      adminToasts.error(apiErrorMessage(err));
    } finally {
      patch(provider.id, { toggling: false });
    }
  }

  async function handleDelete(provider: AIWorkspaceProvider) {
    patch(provider.id, { toggling: true, confirmDelete: false });
    try {
      const result = await api.ai.deleteProviderCredential(provider.id);
      replaceProvider(result.provider);
      patch(provider.id, { toggling: false, live: null, fetchError: "", apiKeyInput: "" });
      adminToasts.success(`کلید پنلی ${provider.label} حذف شد`);
    } catch (err) {
      patch(provider.id, { toggling: false });
      adminToasts.error(apiErrorMessage(err));
    }
  }

  return (
    <div className="bg-background min-h-dvh">
      <div className="mx-auto max-w-6xl px-5 py-8 lg:px-10 lg:py-12">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 font-display text-2xl font-black text-foreground">
              <KeyRound className="h-6 w-6 text-primary" aria-hidden />
              اتصال مدل‌های هوش مصنوعی
            </h1>
            <p className="mt-1 max-w-2xl font-body text-xs leading-6 text-muted-foreground">
              برای هر ارائه‌دهنده کلید API را وارد کنید؛ کلید فقط روی سرور، رمزنگاری‌شده ذخیره
              می‌شود و بعد از ذخیره، مدل‌ها (از جمله مدل‌های رایگان)، پنجرهٔ توکن و اطلاعات
              سهمیهٔ همان سرویس به‌صورت <strong>زنده از API خودش</strong> خوانده و نمایش داده
              می‌شود. توجه: فهرست زندهٔ مدل‌ها با مدل‌هایی که در برنامه مجازند (allowlist رایگان)
              یکی نیست؛ فقط allowlist در فضای کاری قابل انتخاب است.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-secondary/60 bg-card px-3 py-1.5 font-body text-xs text-muted-foreground" role="status" aria-live="polite">
              {providers === null
                ? "…"
                : `${faNumber(readyCount)} از ${faNumber(providers.length)} آماده`}
            </span>
            <Link href="/admin/workspace" className="rounded-full border border-secondary/60 bg-card px-3 py-1.5 font-body text-xs text-primary hover:border-primary/60">
              فضای کاری AI
            </Link>
          </div>
        </div>

        <p className="mb-4 flex items-start gap-2 rounded-xl border border-secondary/60 bg-card p-3 font-body text-xs leading-6 text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          کلید کامل هیچ‌وقت به مرورگر برنمی‌گردد؛ فقط چهار رقم آخر آن نمایش داده می‌شود.
          اگر کلید از قبل در فایل <span dir="ltr" className="font-mono">backend/.env</span> سرور
          بود، می‌توانید همان‌جا نگهش دارید (وضعیت «کلید از سرور») یا با واردکردن کلید جدید در
          همین صفحه آن را به کلید پنلی تبدیل کنید.
        </p>

        {loadError ? (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive" role="alert">
            <span className="flex min-w-0 flex-1 items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>بارگذاری وضعیت اتصال‌ها ناموفق بود: {loadError}</span>
            </span>
            <button type="button" onClick={load} className="min-h-10 shrink-0 rounded-lg border border-destructive/40 px-3 font-body text-xs">
              تلاش دوباره
            </button>
          </div>
        ) : null}

        {providers === null ? (
          <div className="flex justify-center py-16" role="status" aria-label="در حال بارگذاری">
            <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
          </div>
        ) : providers.length === 0 && !loadError ? (
          <p className="rounded-2xl border border-secondary/60 bg-card p-6 text-center font-body text-sm text-muted-foreground">
            ارائه‌دهنده‌ای یافت نشد.
          </p>
        ) : (
          <div className="space-y-4">
            {providers.map((provider) => {
              const ui = uiById[provider.id] ?? defaultUi(provider);
              const enteredKey = ui.apiKeyInput.trim();
              const hasEffectiveKey = Boolean(provider.keyHint) || enteredKey.length > 0;
              const [badgeLabel, badgeCls] = statusBadge(provider);
              const visibleModels = ui.live
                ? ui.freeOnly
                  ? ui.live.models.filter((m) => m.free === true)
                  : ui.live.models
                : [];
              const anyFreeKnown = ui.live?.models.some((m) => m.free !== null) ?? false;

              return (
                <article
                  key={provider.id}
                  className="rounded-2xl border border-secondary/60 bg-card p-5"
                  aria-labelledby={`provider-title-${provider.id}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id={`provider-title-${provider.id}`} className="min-w-0 flex-1 font-display text-base font-black text-foreground">
                      {provider.label}
                    </h2>
                    <span className="rounded-full border border-secondary/60 px-2 py-0.5 font-body text-xs text-muted-foreground">
                      {provider.kind === "gateway" ? "Gateway" : "Inference"}
                    </span>
                    <span className={cn("rounded-full px-2.5 py-0.5 font-body text-xs font-semibold", badgeCls)}>
                      {badgeLabel}
                    </span>
                  </div>

                  <p className="mt-2 font-body text-xs leading-6 text-muted-foreground">
                    {provider.configurationMessage}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 font-body text-xs text-muted-foreground">
                    <span className="rounded-md border border-secondary/60 bg-background px-1.5 py-0.5">{sourceLabel(provider)}</span>
                    {provider.keyHint ? (
                      <span dir="ltr" className="rounded-md border border-secondary/60 bg-background px-1.5 py-0.5 font-mono">
                        {provider.keyHint}
                      </span>
                    ) : null}
                    {provider.id === "cloudflare" && provider.accountId ? (
                      <span dir="ltr" className="rounded-md border border-secondary/60 bg-background px-1.5 py-0.5 font-mono">
                        acct: {provider.accountId}
                      </span>
                    ) : null}
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="block min-w-0">
                      <span className="mb-1.5 block font-body text-xs text-muted-foreground">
                        کلید API {provider.keyHint ? "(برای تغییر، کلید جدید وارد کنید)" : ""}
                      </span>
                      <span className="relative block">
                        <input
                          type={ui.showKey ? "text" : "password"}
                          dir="ltr"
                          autoComplete="off"
                          value={ui.apiKeyInput}
                          disabled={ui.saving || ui.fetching}
                          onChange={(e) => patch(provider.id, { apiKeyInput: e.target.value, fetchError: "" })}
                          placeholder={provider.keyHint ? `••••${provider.keyHint.replace(/^••••/, "")}` : "sk-…"}
                          className={cn(inputCls, "pr-3 pl-11 text-left font-mono text-sm")}
                          aria-label={`کلید API ${provider.label}`}
                        />
                        <button
                          type="button"
                          onClick={() => patch(provider.id, { showKey: !ui.showKey })}
                          aria-label={ui.showKey ? "پنهان‌کردن کلید" : "نمایش کلید واردشده"}
                          className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                          {ui.showKey ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                        </button>
                      </span>
                    </label>

                    {provider.id === "cloudflare" ? (
                      <label className="block min-w-0">
                        <span className="mb-1.5 block font-body text-xs text-muted-foreground">Account ID کلودفلر</span>
                        <input
                          type="text"
                          dir="ltr"
                          autoComplete="off"
                          value={ui.accountIdInput}
                          disabled={ui.saving || ui.fetching}
                          onChange={(e) => patch(provider.id, { accountIdInput: e.target.value })}
                          placeholder="Cloudflare Account ID"
                          className={cn(inputCls, "text-left font-mono text-sm")}
                          aria-label="Account ID کلودفلر"
                        />
                      </label>
                    ) : (
                      <div className="flex items-end pb-1">
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-body text-xs text-muted-foreground">
                          <input
                            type="checkbox"
                            checked={provider.enabled ?? false}
                            disabled={!hasEffectiveKey || ui.toggling || ui.saving || ui.fetching}
                            onChange={(e) => handleToggleEnabled(provider, e.target.checked)}
                            className="h-5 w-5 shrink-0"
                            style={{ accentColor: "hsl(var(--primary))" }}
                            aria-label={`فعال بودن ${provider.label}`}
                          />
                          این ارائه‌دهنده در برنامه فعال باشد
                          {ui.toggling ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                        </label>
                      </div>
                    )}
                  </div>

                  {provider.id === "cloudflare" ? (
                    <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 font-body text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={provider.enabled ?? false}
                        disabled={!hasEffectiveKey || ui.toggling || ui.saving || ui.fetching}
                        onChange={(e) => handleToggleEnabled(provider, e.target.checked)}
                        className="h-5 w-5 shrink-0"
                        style={{ accentColor: "hsl(var(--primary))" }}
                        aria-label={`فعال بودن ${provider.label}`}
                      />
                      این ارائه‌دهنده در برنامه فعال باشد
                      {ui.toggling ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                    </label>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveAndFetch(provider)}
                      disabled={ui.saving || ui.fetching || (!enteredKey && !provider.keyHint && provider.id !== "openrouter")}
                      className="btn-gold inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {ui.saving || ui.fetching ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <RefreshCw className="h-4 w-4" aria-hidden />
                      )}
                      {enteredKey ? "ذخیره کلید و دریافت زندهٔ مدل‌ها" : "دریافت زندهٔ مدل‌ها"}
                    </button>

                    {provider.credentialSource === "panel" ? (
                      ui.confirmDelete ? (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <span className="font-body text-xs text-destructive">کلید پنلی حذف شود؟</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(provider)}
                            disabled={ui.toggling}
                            className="min-h-10 rounded-lg border border-destructive/50 px-3 font-body text-xs text-destructive disabled:opacity-50"
                          >
                            بله، حذف کن
                          </button>
                          <button
                            type="button"
                            onClick={() => patch(provider.id, { confirmDelete: false })}
                            className="min-h-10 rounded-lg border border-secondary/70 px-3 font-body text-xs text-muted-foreground"
                          >
                            انصراف
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => patch(provider.id, { confirmDelete: true })}
                          disabled={ui.saving || ui.fetching}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-secondary/70 px-3 font-body text-xs text-muted-foreground hover:border-destructive/60 hover:text-destructive disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                          حذف کلید پنلی
                        </button>
                      )
                    ) : null}
                  </div>

                  {ui.fetchError ? (
                    <p className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 font-body text-xs leading-6 text-destructive" role="alert">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <span>{ui.fetchError}</span>
                    </p>
                  ) : null}

                  {ui.live ? (
                    <div className="mt-4 rounded-xl border border-secondary/60 bg-background p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 font-body text-sm font-bold text-foreground">
                          <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden />
                          مدل‌های زنده از API — {faNumber(visibleModels.length)} مدل
                          {ui.freeOnly && ui.live.models.length !== visibleModels.length
                            ? ` از ${faNumber(ui.live.models.length)}`
                            : ""}
                        </h3>
                        <span className="font-body text-[11px] text-muted-foreground">
                          دریافت: {faDateTime(ui.live.fetchedAt)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <label className={cn("flex items-center gap-2 font-body text-xs", anyFreeKnown ? "cursor-pointer text-muted-foreground" : "text-muted-foreground/60")}>
                          <input
                            type="checkbox"
                            checked={ui.freeOnly}
                            disabled={!anyFreeKnown}
                            onChange={(e) => patch(provider.id, { freeOnly: e.target.checked })}
                            className="h-4 w-4 shrink-0"
                            style={{ accentColor: "hsl(var(--primary))" }}
                            aria-label="فقط مدل‌های رایگان"
                          />
                          فقط مدل‌های رایگان
                        </label>
                        {!anyFreeKnown ? (
                          <span className="font-body text-[11px] text-muted-foreground">
                            این سرویس رایگان/پولی بودن را در API مشخص نمی‌کند.
                          </span>
                        ) : null}
                      </div>

                      {ui.live.quota &&
                      (ui.live.quota.usage != null ||
                        ui.live.quota.limit != null ||
                        ui.live.quota.limitRemaining != null ||
                        ui.live.quota.isFreeTier != null ||
                        ui.live.quota.notes.length > 0) ? (
                        <div className="mt-3 rounded-lg border border-secondary/60 bg-card/60 p-3">
                          <h4 className="flex items-center gap-1.5 font-body text-xs font-bold text-foreground">
                            <Coins className="h-4 w-4 text-primary" aria-hidden />
                            توکن و سهمیهٔ کلید
                          </h4>
                          <div className="mt-2 flex flex-wrap gap-1.5 font-body text-xs text-muted-foreground">
                            {ui.live.quota.isFreeTier != null ? (
                              <span className="rounded-md border border-secondary/60 bg-background px-2 py-1">
                                وضعیت tier: {ui.live.quota.isFreeTier ? "رایگان (Free Tier)" : "پولی"}
                              </span>
                            ) : null}
                            {ui.live.quota.usage != null ? (
                              <span className="rounded-md border border-secondary/60 bg-background px-2 py-1">
                                مصرف: {faNumber(ui.live.quota.usage)}
                              </span>
                            ) : null}
                            {ui.live.quota.limit != null ? (
                              <span className="rounded-md border border-secondary/60 bg-background px-2 py-1">
                                سقف کلید: {ui.live.quota.limit === -1 ? "نامحدود" : faNumber(ui.live.quota.limit)}
                              </span>
                            ) : null}
                            {ui.live.quota.limitRemaining != null ? (
                              <span className="rounded-md border border-secondary/60 bg-background px-2 py-1">
                                باقی‌مانده: {faNumber(ui.live.quota.limitRemaining)}
                              </span>
                            ) : null}
                          </div>
                          {ui.live.quota.notes.map((note) => (
                            <p key={note} className="mt-1.5 font-body text-[11px] leading-5 text-muted-foreground">
                              {note}
                            </p>
                          ))}
                        </div>
                      ) : null}

                      {visibleModels.length === 0 ? (
                        <p className="mt-3 font-body text-xs text-muted-foreground">
                          مدلی با این فیلتر برگردانده نشد.
                        </p>
                      ) : (
                        <ul className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pl-1" aria-label={`مدل‌های زنده ${provider.label}`}>
                          {visibleModels.map((model) => (
                            <li
                              key={model.id}
                              className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-secondary/50 bg-card/50 px-2.5 py-2"
                            >
                              <span className="min-w-0 max-w-full">
                                {model.name ? (
                                  <span className="block truncate font-body text-xs font-bold text-foreground">{model.name}</span>
                                ) : null}
                                <span dir="ltr" className="block max-w-full truncate text-left font-mono text-[11px] text-muted-foreground">
                                  {model.id}
                                </span>
                              </span>
                              <span className="ms-auto flex flex-wrap items-center gap-1">
                                {model.free === true ? (
                                  <span className="rounded-full border border-emerald-500/50 px-1.5 py-0.5 font-body text-[10px] text-emerald-600 dark:text-emerald-400">رایگان</span>
                                ) : model.free === false ? (
                                  <span className="rounded-full border border-destructive/40 px-1.5 py-0.5 font-body text-[10px] text-destructive">پولی</span>
                                ) : (
                                  <span className="rounded-full border border-secondary/60 px-1.5 py-0.5 font-body text-[10px] text-muted-foreground">رایگان نامشخص</span>
                                )}
                                {model.supportsTools ? (
                                  <span className="rounded-full border border-primary/50 px-1.5 py-0.5 font-body text-[10px] text-primary">ابزارپذیر</span>
                                ) : null}
                                {model.contextWindow != null ? (
                                  <span className="rounded-full border border-secondary/60 px-1.5 py-0.5 font-body text-[10px] text-muted-foreground">
                                    پنجره: {faNumber(model.contextWindow)} توکن
                                  </span>
                                ) : null}
                                {model.maxOutputTokens != null ? (
                                  <span className="rounded-full border border-secondary/60 px-1.5 py-0.5 font-body text-[10px] text-muted-foreground">
                                    خروجی: {faNumber(model.maxOutputTokens)}
                                  </span>
                                ) : null}
                                {model.pricing ? (
                                  <span dir="ltr" className="max-w-44 truncate rounded-full border border-secondary/60 px-1.5 py-0.5 font-body text-[10px] text-muted-foreground">
                                    {model.pricing}
                                  </span>
                                ) : null}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  <details className="mt-4 border-t border-secondary/50 pt-3">
                    <summary className="cursor-pointer font-body text-xs font-bold text-primary">
                      مدل‌های فعال در برنامه و جزئیات سهمیه/هزینه
                    </summary>
                    <p className="mt-2 font-body text-xs leading-6 text-muted-foreground">
                      {provider.pricingNote}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {provider.models.map((model) => (
                        <span
                          key={model.id}
                          className="rounded-md border border-secondary/50 bg-background px-2 py-1 font-body text-xs text-foreground"
                          title={model.id}
                        >
                          {model.label}
                          {model.freeTier ? (
                            <span className="text-muted-foreground">
                              {" "}· {model.freeTier === "zero-rated" ? "نرخ توکن صفر" : "سهمیهٔ محدود"}
                            </span>
                          ) : null}
                        </span>
                      ))}
                      {provider.imageModels.map((model) => (
                        <span
                          key={model.id}
                          className="rounded-md border border-primary/40 bg-background px-2 py-1 font-body text-xs text-foreground"
                          title={model.id}
                        >
                          {model.label} · تصویر
                        </span>
                      ))}
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
