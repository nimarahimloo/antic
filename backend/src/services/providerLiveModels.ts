import { ErrorCode, HttpError } from "../lib/errors.js";
import { listAIProviders, type AIProviderId } from "./aiProviders.js";
import {
  envProviderApiKey,
  getStoredCredential,
  resolveCloudflareCredentials,
  resolveProviderApiKey,
} from "./providerCredentials.js";

/**
 * Live model catalogs fetched from each provider's own API with the effective
 * key (entered in the panel, saved, or env fallback). Fields are normalized
 * defensively: providers expose different shapes, and many do not expose
 * quota/usage at all — unknown fields stay null instead of being invented.
 */

export interface LiveModelInfo {
  id: string;
  name: string | null;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  /** true = provider reports zero price / allowlisted free model; null = API does not say. */
  free: boolean | null;
  pricing: string | null;
  supportsTools: boolean | null;
}

export interface ProviderQuotaInfo {
  isFreeTier: boolean | null;
  usage: number | null;
  limit: number | null;
  limitRemaining: number | null;
  notes: string[];
}

export interface ProviderLiveModelsResult {
  providerId: AIProviderId;
  fetchedAt: string;
  source: "entered-key" | "stored-key" | "env-key" | "public";
  models: LiveModelInfo[];
  quota: ProviderQuotaInfo;
}

const EMPTY_QUOTA: ProviderQuotaInfo = {
  isFreeTier: null,
  usage: null,
  limit: null,
  limitRemaining: null,
  notes: [],
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function isZeroPrice(value: unknown): boolean {
  const n = asNumber(value);
  return n === 0;
}

async function fetchJson(
  url: string,
  init: RequestInit,
  providerLabel: string,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new HttpError(502, ErrorCode.PROVIDER_ERROR, `ارتباط با API ${providerLabel} برقرار نشد؛ کمی بعد دوباره تلاش کنید.`);
  }
  if (response.ok) return response.json().catch(() => ({}));

  if (response.status === 401 || response.status === 403) {
    throw new HttpError(400, ErrorCode.PROVIDER_ERROR, `کلید API برای ${providerLabel} نامعتبر است (پاسخ ${response.status}). کلید را بررسی و دوباره تلاش کنید.`);
  }
  if (response.status === 429) {
    throw new HttpError(429, ErrorCode.PROVIDER_ERROR, `${providerLabel} سقف نرخ/سهمیه را رد کرده است؛ کمی بعد دوباره تلاش کنید.`);
  }
  throw new HttpError(502, ErrorCode.PROVIDER_ERROR, `API ${providerLabel} خطای ${response.status} برگرداند؛ مدل‌ها دریافت نشدند.`);
}

function allowlistedFreeIds(providerId: AIProviderId): Set<string> {
  const provider = listAIProviders().find((item) => item.id === providerId);
  return new Set((provider?.models ?? []).map((m) => m.id));
}

function resolveKey(
  providerId: AIProviderId,
  override?: string,
): { apiKey: string | undefined; source: ProviderLiveModelsResult["source"] } {
  const entered = override?.trim();
  if (entered) return { apiKey: entered, source: "entered-key" };
  if (getStoredCredential(providerId)) {
    return { apiKey: resolveProviderApiKey(providerId), source: "stored-key" };
  }
  const envKey = envProviderApiKey(providerId);
  if (envKey) return { apiKey: envKey, source: "env-key" };
  return { apiKey: undefined, source: "public" };
}

function requireKey(
  providerId: AIProviderId,
  apiKey: string | undefined,
  label: string,
): string {
  if (!apiKey) {
    throw new HttpError(
      400,
      ErrorCode.PROVIDER_ERROR,
      `برای دریافت زندهٔ مدل‌های ${label} ابتدا کلید API را در همین صفحه وارد کنید.`,
    );
  }
  void providerId;
  return apiKey;
}

/* ------------------------------- parsers ------------------------------- */

export function parseGoogleModels(payload: unknown, freeIds: Set<string>): LiveModelInfo[] {
  const rows = Array.isArray(asRecord(payload).models) ? (asRecord(payload).models as unknown[]) : [];
  return rows
    .map((row) => asRecord(row))
    .filter((m) => {
      const methods = Array.isArray(m.supportedGenerationMethods)
        ? (m.supportedGenerationMethods as unknown[]).map(String)
        : [];
      return methods.length === 0 || methods.includes("generateContent");
    })
    .map((m) => {
      const rawName = asString(m.name) ?? "";
      const id = rawName.replace(/^models\//, "");
      return {
        id,
        name: asString(m.displayName),
        contextWindow: asNumber(m.inputTokenLimit),
        maxOutputTokens: asNumber(m.outputTokenLimit),
        free: freeIds.has(id) ? true : null,
        pricing: null,
        supportsTools: null,
      };
    })
    .filter((m) => m.id);
}

export function parseOpenAiStyleModels(
  payload: unknown,
  opts: { freeIds: Set<string>; freeByDefault?: boolean },
): LiveModelInfo[] {
  const data = Array.isArray(asRecord(payload).data) ? (asRecord(payload).data as unknown[]) : [];
  return data
    .map((row) => asRecord(row))
    .map((m) => {
      const id = asString(m.id) ?? "";
      return {
        id,
        name: asString(m.name),
        contextWindow: asNumber(m.context_window) ?? asNumber(m.contextWindow),
        maxOutputTokens:
          asNumber(m.max_completion_token_count) ??
          asNumber(m.max_output_tokens) ??
          asNumber(m.maxOutputTokens),
        free: opts.freeIds.has(id) ? true : (opts.freeByDefault ?? null),
        pricing: null,
        supportsTools: null,
      };
    })
    .filter((m) => m.id);
}

export function parseOpenRouterModels(payload: unknown): LiveModelInfo[] {
  const data = Array.isArray(asRecord(payload).data) ? (asRecord(payload).data as unknown[]) : [];
  return data
    .map((row) => asRecord(row))
    .map((m) => {
      const id = asString(m.id) ?? "";
      const pricing = asRecord(m.pricing);
      const topProvider = asRecord(m.top_provider);
      const promptPrice = pricing.prompt;
      const completionPrice = pricing.completion;
      const isFree =
        id.endsWith(":free") ||
        (isZeroPrice(promptPrice) && isZeroPrice(completionPrice));
      const supported = Array.isArray(m.supported_parameters)
        ? (m.supported_parameters as unknown[]).map(String)
        : null;
      return {
        id,
        name: asString(m.name),
        contextWindow: asNumber(m.context_length),
        maxOutputTokens: asNumber(topProvider.max_completion_tokens),
        free: isFree,
        pricing: isFree
          ? "رایگان"
          : promptPrice != null || completionPrice != null
            ? `prompt:${String(promptPrice)} / completion:${String(completionPrice)} (هر توکن)`
            : null,
        supportsTools: supported ? supported.includes("tools") : null,
      };
    })
    .filter((m) => m.id);
}

export function parseVercelModels(payload: unknown): LiveModelInfo[] {
  const data = Array.isArray(asRecord(payload).data) ? (asRecord(payload).data as unknown[]) : [];
  return data
    .map((row) => asRecord(row))
    .map((m) => {
      const id = asString(m.id) ?? "";
      const pricing = asRecord(m.pricing);
      const inputPrice = pricing.input;
      const outputPrice = pricing.output;
      const hasPricing = inputPrice != null || outputPrice != null;
      const isFree = hasPricing && isZeroPrice(inputPrice) && isZeroPrice(outputPrice);
      return {
        id,
        name: asString(m.name),
        contextWindow:
          asNumber(m.contextWindow) ?? asNumber(m.context_window) ?? asNumber(m.maxTokens),
        maxOutputTokens: asNumber(m.maxOutputTokens) ?? asNumber(m.max_output_tokens),
        free: hasPricing ? isFree : null,
        pricing: isFree
          ? "رایگان"
          : hasPricing
            ? `input:${String(inputPrice)} / output:${String(outputPrice)}`
            : null,
        supportsTools: null,
      };
    })
    .filter((m) => m.id);
}

export function parseCloudflareModels(payload: unknown, freeIds: Set<string>): LiveModelInfo[] {
  const result = Array.isArray(asRecord(payload).result)
    ? (asRecord(payload).result as unknown[])
    : [];
  return result
    .map((row) => asRecord(row))
    .map((m) => {
      const task = asRecord(m.task);
      const taskName = asString(task.name) ?? asString(m.task) ?? "";
      const id = asString(m.name) ?? "";
      let contextWindow: number | null = null;
      if (Array.isArray(m.properties)) {
        for (const prop of m.properties as unknown[]) {
          const p = asRecord(prop);
          const key = `${asString(p.property_id) ?? ""}`;
          if (/context/i.test(key)) {
            contextWindow = asNumber(p.value) ?? contextWindow;
          }
        }
      }
      return {
        id,
        name: asString(m.description),
        contextWindow,
        maxOutputTokens: null,
        free: freeIds.has(id) ? true : null,
        pricing: null,
        supportsTools: null,
        taskName,
      };
    })
    .filter((m) => m.id && /text generation/i.test(m.taskName))
    .map(({ taskName: _taskName, ...model }) => model);
}

/* ------------------------------ fetchers ------------------------------- */

export async function fetchProviderLiveModels(
  providerId: AIProviderId,
  opts: { apiKey?: string; accountId?: string } = {},
): Promise<ProviderLiveModelsResult> {
  const fetchedAt = new Date().toISOString();
  const base = { providerId, fetchedAt };

  if (providerId === "google") {
    const { apiKey, source } = resolveKey(providerId, opts.apiKey);
    const key = requireKey(providerId, apiKey, "Google Gemini");
    const payload = await fetchJson(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
      { headers: { "x-goog-api-key": key } },
      "Google Gemini",
    );
    return {
      ...base,
      source,
      models: parseGoogleModels(payload, allowlistedFreeIds(providerId)),
      quota: {
        ...EMPTY_QUOTA,
        notes: [
          "سقف مصرف روزانهٔ Free Tier از این API قابل دریافت نیست؛ سقف هر مدل (پنجرهٔ ورودی/خروجی) در جدول مدل‌ها آمده است.",
        ],
      },
    };
  }

  if (providerId === "nvidia") {
    const { apiKey, source } = resolveKey(providerId, opts.apiKey);
    const key = requireKey(providerId, apiKey, "NVIDIA");
    const payload = await fetchJson(
      "https://integrate.api.nvidia.com/v1/models",
      { headers: { Authorization: `Bearer ${key}` } },
      "NVIDIA",
    );
    return {
      ...base,
      source,
      models: parseOpenAiStyleModels(payload, { freeIds: allowlistedFreeIds(providerId) }),
      quota: {
        ...EMPTY_QUOTA,
        notes: [
          "کوئوتای endpointهای رایگان NVIDIA از API قابل دریافت نیست؛ فقط مدل‌های allowlist برنامه واقعاً در فضای کاری قابل انتخاب‌اند.",
        ],
      },
    };
  }

  if (providerId === "groq") {
    const { apiKey, source } = resolveKey(providerId, opts.apiKey);
    const key = requireKey(providerId, apiKey, "Groq");
    const payload = await fetchJson(
      "https://api.groq.com/openai/v1/models",
      { headers: { Authorization: `Bearer ${key}` } },
      "Groq",
    );
    return {
      ...base,
      source,
      // Groq serves this catalog under the key's plan; on a Free Plan key the
      // listed models are quota-limited free models, not per-token billed.
      models: parseOpenAiStyleModels(payload, {
        freeIds: allowlistedFreeIds(providerId),
        freeByDefault: true,
      }),
      quota: {
        ...EMPTY_QUOTA,
        isFreeTier: true,
        notes: [
          "سقف‌های Free Plan (درخواست/دقیقه و توکن/دقیقه) برای هر مدل از این API برنمی‌گردد؛ پنجرهٔ کانتکست هر مدل در جدول آمده است.",
        ],
      },
    };
  }

  if (providerId === "openrouter") {
    const { apiKey, source } = resolveKey(providerId, opts.apiKey);
    const headers: Record<string, string> = apiKey
      ? { Authorization: `Bearer ${apiKey}` }
      : {};
    const payload = await fetchJson(
      "https://openrouter.ai/api/v1/models",
      { headers },
      "OpenRouter",
    );
    let quota: ProviderQuotaInfo = { ...EMPTY_QUOTA };
    if (apiKey) {
      try {
        const keyInfo = await fetchJson(
          "https://openrouter.ai/api/v1/auth/key",
          { headers: { Authorization: `Bearer ${apiKey}` } },
          "OpenRouter",
        );
        const data = asRecord(asRecord(keyInfo).data);
        quota = {
          isFreeTier: typeof data.is_free_tier === "boolean" ? data.is_free_tier : null,
          usage: asNumber(data.usage),
          limit: asNumber(data.limit),
          limitRemaining: asNumber(data.limit_remaining),
          notes: [
            "usage/limit از API کلید OpenRouter است؛ سقف روزانهٔ مدل‌های :free جدا از سقف اعتبار کلید اعمال می‌شود.",
          ],
        };
      } catch {
        quota = {
          ...EMPTY_QUOTA,
          notes: ["اطلاعات مصرف کلید از OpenRouter دریافت نشد؛ فهرست مدل‌ها از کاتالوگ عمومی است."],
        };
      }
    }
    return { ...base, source, models: parseOpenRouterModels(payload), quota };
  }

  if (providerId === "vercel") {
    const { apiKey, source } = resolveKey(providerId, opts.apiKey);
    const key = requireKey(providerId, apiKey, "Vercel AI Gateway");
    const payload = await fetchJson(
      "https://ai-gateway.vercel.sh/v1/models",
      { headers: { Authorization: `Bearer ${key}` } },
      "Vercel AI Gateway",
    );
    return {
      ...base,
      source,
      models: parseVercelModels(payload),
      quota: {
        ...EMPTY_QUOTA,
        notes: [
          "قیمت هر مدل از کاتالوگ Gateway خوانده شده است؛ اعتبار مصرفی تیم از این API برنمی‌گردد.",
        ],
      },
    };
  }

  // cloudflare
  const { apiKey } = resolveKey(providerId, opts.apiKey);
  const stored = resolveCloudflareCredentials();
  const accountId = opts.accountId?.trim() || stored.accountId;
  const token = requireKey(providerId, apiKey, "Cloudflare Workers AI");
  if (!accountId) {
    throw new HttpError(
      400,
      ErrorCode.PROVIDER_ERROR,
      "برای Cloudflare علاوه بر توکن، Account ID هم لازم است؛ آن را در همین صفحه وارد کنید.",
    );
  }
  const payload = await fetchJson(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/models/search?page=1&per_page=1000`,
    { headers: { Authorization: `Bearer ${token}` } },
    "Cloudflare Workers AI",
  );
  if (asRecord(payload).success === false) {
    throw new HttpError(400, ErrorCode.PROVIDER_ERROR, "کلید یا Account ID کلودفلر نامعتبر است؛ مدل‌ها دریافت نشدند.");
  }
  return {
    ...base,
    source: opts.apiKey?.trim() ? "entered-key" : getStoredCredential(providerId) ? "stored-key" : "env-key",
    models: parseCloudflareModels(payload, allowlistedFreeIds(providerId)),
    quota: {
      ...EMPTY_QUOTA,
      notes: [
        "مصرف Workers AI با واحد Neuron حساب می‌شود و سهمیهٔ باقی‌مانده از این API قابل دریافت نیست؛ نرخ نورون مدل‌های allowlist در فهرست برنامه آمده است.",
      ],
    },
  };
}
