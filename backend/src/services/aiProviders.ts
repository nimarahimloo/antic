import type { LanguageModel } from "ai";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { HttpError } from "../lib/errors.js";
import { getWorkersAIChatModel } from "./cloudflareWorkersAI.js";
import {
  getStoredCredential,
  maskKeyHint,
  resolveCloudflareCredentials,
  resolveProviderApiKey,
  resolveProviderEnabled,
  storedAccountId,
} from "./providerCredentials.js";

export type AIProviderId = "cloudflare" | "google" | "nvidia" | "openrouter" | "groq" | "vercel";
export type AIProviderKind = "inference" | "gateway";
export type AIFreeTier = "quota-limited" | "zero-rated";

export type AIModelInfo = {
  id: string;
  label: string;
  supportsTools: boolean;
  freeTier?: AIFreeTier;
  /** Workers AI neuron rates per one million tokens. */
  inputNeuronsPerMillion?: number;
  outputNeuronsPerMillion?: number;
};

export type AIImageModelInfo = {
  id: string;
  label: string;
  supportsReferences: boolean;
  maxReferences: number;
  /**
   * Output-quality order for automatic image routing. Lower is better.
   * Ranks are global across providers so the best available free model is
   * always attempted first, regardless of provider.
   */
  qualityRank: number;
};

export type AIProviderInfo = {
  id: AIProviderId;
  label: string;
  kind: AIProviderKind;
  configured: boolean;
  configurationMessage: string;
  pricingNote: string;
  models: AIModelInfo[];
  imageModels: AIImageModelInfo[];
  /** Where the effective key comes from. Only populated for admin callers. */
  credentialSource?: "panel" | "env" | "none";
  /** Masked hint (last 4 chars) of the effective key. Admin callers only. */
  keyHint?: string | null;
  /** Effective enablement (panel toggle wins over the AI_ENABLE_* env flag). */
  enabled?: boolean;
  /** Cloudflare only; not a secret. Admin callers only. */
  accountId?: string | null;
};

const CLOUDFLARE_MODELS: AIModelInfo[] = [
  {
    id: "@cf/openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    supportsTools: true,
    freeTier: "quota-limited",
    inputNeuronsPerMillion: 18_182,
    outputNeuronsPerMillion: 27_273,
  },
  {
    id: "@cf/openai/gpt-oss-120b",
    label: "GPT-OSS 120B",
    supportsTools: true,
    freeTier: "quota-limited",
    inputNeuronsPerMillion: 31_818,
    outputNeuronsPerMillion: 68_182,
  },
  {
    // Listed for discovery/manual selection only: GLM-4.7-Flash is served on
    // Workers AI's OpenAI-compatible endpoint, not on the /ai/run REST route
    // used by the Agents SDK provider below (which 404s for this model), so
    // it must never be the automatic default.
    id: "@cf/zai-org/glm-4.7-flash",
    label: "GLM 4.7 Flash",
    supportsTools: true,
    freeTier: "quota-limited",
    inputNeuronsPerMillion: 5_500,
    outputNeuronsPerMillion: 36_400,
  },
];

const GOOGLE_MODELS: AIModelInfo[] = [
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    supportsTools: true,
    freeTier: "quota-limited",
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    supportsTools: true,
    freeTier: "quota-limited",
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    supportsTools: true,
    freeTier: "quota-limited",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite",
    supportsTools: true,
    freeTier: "quota-limited",
  },
];

// OpenRouter's free catalogue changes frequently. Keep an explicit allowlist so
// a paid model can never be selected by accident.
const OPENROUTER_MODELS: AIModelInfo[] = [
  {
    id: "google/gemma-4-26b-a4b-it:free",
    label: "Gemma 4 26B (Free)",
    supportsTools: true,
    freeTier: "zero-rated",
  },
  {
    id: "liquid/lfm-3-1.7b:free",
    label: "LFM 3 1.7B (Free)",
    supportsTools: true,
    freeTier: "zero-rated",
  },
  {
    id: "baidu/ernie-5.5-flash-preview:free",
    label: "ERNIE 5.5 Flash (Free)",
    supportsTools: true,
    freeTier: "zero-rated",
  },
];

// NVIDIA NIM — hosted, OpenAI-compatible inference on DGX Cloud.
// All models below are verified free endpoints on build.nvidia.com (as of
// 2026-11-23). Model IDs are taken from the live catalog at
// https://integrate.api.nvidia.com/v1/models and cross-checked against the
// free-endpoint list at https://build.nvidia.com/models.
//
// Verified working chat models:
//   nvidia/nemotron-3.5-lightning-30b-a3b — fast MoE (verified)
//   nvidia/nemotron-3-ultra-550b-a55b     — largest Nemotron (verified)
//   nvidia/nemotron-3.5-bolt-e4b          — compact agentic (verified free)
//   openai/gpt-oss-20b                    — open-source GPT-OSS (verified free)
//
// RETIRED (end of life 2026-10-03):
//   nvidia/nemotron-3-super-120b-a12b     — no longer available (410 Gone)
//
// NOT included (not confirmed as free/working on live /v1/models):
//   mistralai/mistral-nemotron         — dropped from free list 2026-09-28
//   meta/llama-3.1-8b-instruct         — not in live /v1/models list
const NVIDIA_MODELS: AIModelInfo[] = [
  {
    id: "nvidia/nemotron-3.5-lightning-30b-a3b",
    label: "Nemotron 3.5 Lightning 30B (NVIDIA Free)",
    supportsTools: true,
    freeTier: "quota-limited",
  },
  {
    id: "nvidia/nemotron-3-ultra-550b-a55b",
    label: "Nemotron 3 Ultra 550B (NVIDIA Free)",
    supportsTools: true,
    freeTier: "quota-limited",
  },
  {
    id: "nvidia/nemotron-3.5-bolt-e4b",
    label: "Nemotron 3.5 Bolt E4B (NVIDIA Free)",
    supportsTools: true,
    freeTier: "quota-limited",
  },
  {
    id: "openai/gpt-oss-20b",
    label: "GPT-OSS 20B (NVIDIA Free)",
    supportsTools: true,
    freeTier: "quota-limited",
  },
];

// Groq's official Free Plan lists GPT-OSS 120B with tool use and a
// model-specific quota. Keep the adapter to this verified free-plan model.
const GROQ_MODELS: AIModelInfo[] = [
  {
    id: "openai/gpt-oss-120b",
    label: "GPT-OSS 120B (سهمیهٔ Free در Groq)",
    supportsTools: true,
    freeTier: "quota-limited",
  },
];

// Vercel AI Gateway's current free-tier catalogue lists this zero-priced model
// with tool use. No paid model or application-level fallback is allowlisted.
const VERCEL_MODELS: AIModelInfo[] = [
  {
    id: "nvidia/nemotron-3.5-lightning-free",
    label: "Nemotron 3.5 Lightning (مدل Free در Vercel Gateway)",
    supportsTools: true,
    freeTier: "zero-rated",
  },
];

// Automatic image routing is quality-first: the highest-quality free model is
// attempted first and the next model is used only when it fails or is
// unavailable. Keep the ranks aligned with the documented output quality of
// each model, not with their speed or quota cost.
const CLOUDFLARE_IMAGE_MODELS: AIImageModelInfo[] = [
  { id: "@cf/black-forest-labs/flux-2-dev", label: "FLUX.2 Dev", supportsReferences: true, maxReferences: 4, qualityRank: 1 },
  { id: "@cf/black-forest-labs/flux-2-klein-9b", label: "FLUX.2 Klein 9B", supportsReferences: true, maxReferences: 4, qualityRank: 2 },
  { id: "@cf/black-forest-labs/flux-2-klein-4b", label: "FLUX.2 Klein 4B", supportsReferences: true, maxReferences: 4, qualityRank: 3 },
];
const NVIDIA_IMAGE_MODELS: AIImageModelInfo[] = [
  { id: "nvidia/cosmos3-nano", label: "Cosmos 3 Nano (Free Preview)", supportsReferences: false, maxReferences: 0, qualityRank: 4 },
];

function enabled(name: string, defaultValue = false) {
  const value = process.env[name];
  if (value === undefined) return defaultValue;
  return value.trim().toLowerCase() === "true" || value === "1";
}

function cloudflareCredentials() {
  return resolveCloudflareCredentials();
}

function googleApiKey() {
  return resolveProviderApiKey("google");
}

function openRouterApiKey() {
  return resolveProviderApiKey("openrouter");
}

function nvidiaApiKey() {
  return resolveProviderApiKey("nvidia");
}

function groqApiKey() {
  return resolveProviderApiKey("groq");
}

function vercelGatewayApiKey() {
  return resolveProviderApiKey("vercel");
}

export function isCloudflareConfigured() {
  const { accountId, apiToken } = cloudflareCredentials();
  return (
    resolveProviderEnabled("cloudflare", enabled("AI_ENABLE_CLOUDFLARE")) &&
    Boolean(accountId && apiToken)
  );
}

export function isGoogleConfigured() {
  return resolveProviderEnabled("google", enabled("AI_ENABLE_GOOGLE")) && Boolean(googleApiKey());
}

export function isNVIDIAConfigured() {
  return resolveProviderEnabled("nvidia", enabled("AI_ENABLE_NVIDIA")) && Boolean(nvidiaApiKey());
}

export function isOpenRouterConfigured() {
  return (
    resolveProviderEnabled("openrouter", enabled("AI_ENABLE_OPENROUTER")) &&
    Boolean(openRouterApiKey())
  );
}

export function isGroqConfigured() {
  return resolveProviderEnabled("groq", enabled("AI_ENABLE_GROQ")) && Boolean(groqApiKey());
}

export function isVercelConfigured() {
  return (
    resolveProviderEnabled("vercel", enabled("AI_ENABLE_VERCEL_AI_GATEWAY")) &&
    Boolean(vercelGatewayApiKey())
  );
}

function credentialDetails(
  id: AIProviderId,
  envEnabled: boolean,
  key: string | undefined,
  includeDetails: boolean,
): Pick<AIProviderInfo, "credentialSource" | "keyHint" | "enabled" | "accountId"> {
  const enabledNow = resolveProviderEnabled(id, envEnabled);
  if (!includeDetails) return { enabled: enabledNow };
  const stored = getStoredCredential(id);
  return {
    credentialSource: stored ? "panel" : key ? "env" : "none",
    keyHint: key ? maskKeyHint(key) : null,
    enabled: enabledNow,
    accountId: storedAccountId(id),
  };
}

export function listAIProviders(includeCredentialDetails = false): AIProviderInfo[] {
  const { accountId, apiToken } = cloudflareCredentials();
  const cloudflareReady = isCloudflareConfigured();
  const googleReady = isGoogleConfigured();
  const nvidiaReady = isNVIDIAConfigured();
  const openRouterReady = isOpenRouterConfigured();
  const groqReady = isGroqConfigured();
  const vercelReady = isVercelConfigured();

  const missingKeyHint = "کلیدی ثبت نشده است؛ از صفحهٔ «اتصال مدل‌های AI» کلید را وارد کنید.";
  const disabledHint = "کلید ثبت شده ولی این ارائه‌دهنده غیرفعال است؛ از صفحهٔ «اتصال مدل‌های AI» فعالش کنید.";

  return [
    {
      id: "cloudflare",
      label: "Cloudflare Workers AI",
      kind: "inference",
      configured: cloudflareReady,
      configurationMessage: cloudflareReady
        ? "متصل — سهمیهٔ روزانهٔ Workers AI فعال است."
        : !accountId || !apiToken
          ? "برای فعال‌سازی، در صفحهٔ «اتصال مدل‌های AI» توکن و Account ID را وارد کنید (یا CLOUDFLARE_ACCOUNT_ID و CLOUDFLARE_API_TOKEN در backend)."
          : disabledHint,
      pricingNote:
        "سهمیهٔ Workers Free محدود است؛ مصرف مازاد در Workers Paid صورتحساب دارد. حساب Gateway متصل postpaid است، بنابراین فعال‌سازی به‌تنهایی سقف صورتحساب ایجاد نمی‌کند.",
      models: CLOUDFLARE_MODELS,
      imageModels: cloudflareReady ? CLOUDFLARE_IMAGE_MODELS : [],
      ...credentialDetails("cloudflare", enabled("AI_ENABLE_CLOUDFLARE"), apiToken, includeCredentialDetails),
    },
    {
      id: "google",
      label: "Google Gemini (Free)",
      kind: "inference",
      configured: googleReady,
      configurationMessage: googleReady
        ? "متصل — فقط مدل‌های Free مجاز هستند."
        : !googleApiKey()
          ? `${missingKeyHint} (GOOGLE_GENERATIVE_AI_API_KEY)`
          : disabledHint,
      pricingNote:
        "Free Tier فقط برای مدل‌ها/سهمیه‌های واجدشرایط است؛ سهمیهٔ پروژه و مناطق پشتیبانی‌شده را در AI Studio بررسی کنید. در Free Tier ممکن است داده برای بهبود محصولات استفاده شود.",
      models: GOOGLE_MODELS,
      imageModels: [],
      ...credentialDetails("google", enabled("AI_ENABLE_GOOGLE"), googleApiKey(), includeCredentialDetails),
    },
    {
      id: "nvidia",
      label: "NVIDIA NIM (Free)",
      kind: "inference",
      configured: nvidiaReady,
      configurationMessage: nvidiaReady
        ? "متصل — سهمیهٔ رایگان NVIDIA NIM فعال است (بدون کارت بانکی)."
        : !nvidiaApiKey()
          ? `${missingKeyHint} کلید را از build.nvidia.com/settings دریافت کنید.`
          : disabledHint,
      pricingNote:
        "دسترسی و محدودیت endpointهای Free به حساب و ظرفیت جاری NVIDIA وابسته است؛ quota را در داشبورد بررسی کنید.",
      models: NVIDIA_MODELS,
      imageModels: nvidiaReady ? NVIDIA_IMAGE_MODELS : [],
      ...credentialDetails("nvidia", enabled("AI_ENABLE_NVIDIA"), nvidiaApiKey(), includeCredentialDetails),
    },
    {
      id: "openrouter",
      label: "OpenRouter (Free)",
      kind: "gateway",
      configured: openRouterReady,
      configurationMessage: openRouterReady
        ? "متصل — فقط مدل‌های :free مجاز هستند."
        : !openRouterApiKey()
          ? `${missingKeyHint} (OPENROUTER_API_KEY)`
          : disabledHint,
      pricingNote:
        "فقط variantهای :free در allowlist هستند؛ درخواست رایگان محدودیت روزانه دارد و فهرست/ظرفیت می‌تواند تغییر کند. اپ هیچ fallback به مدل پولی تعریف نمی‌کند.",
      models: OPENROUTER_MODELS,
      imageModels: [],
      ...credentialDetails("openrouter", enabled("AI_ENABLE_OPENROUTER"), openRouterApiKey(), includeCredentialDetails),
    },
    {
      id: "groq",
      label: "GroqCloud (Free Plan)",
      kind: "inference",
      configured: groqReady,
      configurationMessage: groqReady
        ? "متصل — فقط GPT-OSS 120B با سهمیهٔ Free Plan مجاز است."
        : !groqApiKey()
          ? `${missingKeyHint} (GROQ_API_KEY)`
          : disabledHint,
      pricingNote:
        "Free Plan برای این مدل سقف‌های سازمانی دارد؛ در عبور از حد درخواست 429 می‌گیرد. قیمت‌های Developer Plan جدا هستند؛ طرح پولی را فعال نکنید مگر با پذیرش هزینه.",
      models: GROQ_MODELS,
      imageModels: [],
      ...credentialDetails("groq", enabled("AI_ENABLE_GROQ"), groqApiKey(), includeCredentialDetails),
    },
    {
      id: "vercel",
      label: "Vercel AI Gateway (مدل Free)",
      kind: "gateway",
      configured: vercelReady,
      configurationMessage: vercelReady
        ? "متصل — فقط Nemotron مدل نرخ‌صفر با tool use مجاز است؛ eligibility حساب خود را تأیید کنید."
        : !vercelGatewayApiKey()
          ? `${missingKeyHint} (VERCEL_AI_GATEWAY_API_KEY)`
          : disabledHint,
      pricingNote:
        "مدل allowlist‌شده در کاتالوگ نرخ Free دارد. استفاده از اعتبار Free Gateway نیازمند روش پرداخت معتبر تیم است؛ خرید اعتبار، BYOK یا add-onها می‌توانند هزینه ایجاد کنند. از مدل‌های دیگر و fallback در تنظیمات Gateway استفاده نکنید.",
      models: VERCEL_MODELS,
      imageModels: [],
      ...credentialDetails("vercel", enabled("AI_ENABLE_VERCEL_AI_GATEWAY"), vercelGatewayApiKey(), includeCredentialDetails),
    },
  ];
}

function providerInfo(id: AIProviderId) {
  const info = listAIProviders().find((item) => item.id === id);
  if (!info) throw new HttpError(400, "ارائه‌دهندهٔ هوش مصنوعی نامعتبر است.");
  return info;
}

export function getAIModelInfo(providerId: AIProviderId, modelId?: string): AIModelInfo {
  const provider = providerInfo(providerId);
  if (!provider.configured) {
    throw new HttpError(503, provider.configurationMessage);
  }
  const model = provider.models.find((item) => item.id === modelId);
  if (!model) {
    throw new HttpError(400, "مدل انتخاب‌شده برای این ارائه‌دهنده معتبر نیست.");
  }
  return model;
}

export function getAIImageModelInfo(providerId: AIProviderId, modelId?: string): AIImageModelInfo {
  const provider = providerInfo(providerId);
  if (!provider.configured) throw new HttpError(503, provider.configurationMessage);
  const model = provider.imageModels.find((item) => item.id === modelId);
  if (!model) throw new HttpError(400, "مدل تولید تصویر انتخاب‌شده برای این ارائه‌دهنده معتبر نیست.");
  return model;
}

export function getChatModel(providerId: AIProviderId, modelId: string): LanguageModel {
  getAIModelInfo(providerId, modelId);

  if (providerId === "cloudflare") {
    return getWorkersAIChatModel(modelId);
  }

  if (providerId === "google") {
    const apiKey = googleApiKey();
    if (!apiKey) throw new HttpError(503, "کلید Google Gemini تنظیم نشده است.");
    const provider = createGoogle({ apiKey });
    return provider(modelId);
  }

  if (providerId === "nvidia") {
    const apiKey = nvidiaApiKey();
    if (!apiKey) throw new HttpError(503, "کلید NVIDIA API تنظیم نشده است.");
    const provider = createOpenAICompatible({
      name: "nvidia-nim",
      baseURL: "https://integrate.api.nvidia.com/v1",
      apiKey,
      includeUsage: true,
    });
    return provider(modelId);
  }

  if (providerId === "groq") {
    const apiKey = groqApiKey();
    if (!apiKey) throw new HttpError(503, "کلید Groq API تنظیم نشده است.");
    const provider = createOpenAICompatible({
      name: "groq",
      baseURL: "https://api.groq.com/openai/v1",
      apiKey,
      includeUsage: true,
    });
    return provider(modelId);
  }

  if (providerId === "vercel") {
    const apiKey = vercelGatewayApiKey();
    if (!apiKey) throw new HttpError(503, "کلید Vercel AI Gateway تنظیم نشده است.");
    const provider = createOpenAICompatible({
      name: "vercel-ai-gateway",
      baseURL: "https://ai-gateway.vercel.sh/v1",
      apiKey,
      includeUsage: true,
    });
    return provider(modelId);
  }

  const apiKey = openRouterApiKey();
  if (!apiKey) throw new HttpError(503, "کلید OpenRouter تنظیم نشده است.");
  const provider = createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    includeUsage: true,
    headers: {
      "X-Title": "Pardeh Antic AI Workspace",
      ...(process.env.PUBLIC_BASE_URL
        ? { "HTTP-Referer": process.env.PUBLIC_BASE_URL }
        : {}),
    },
  });
  return provider(modelId);
}

export function getDefaultChatModel(providerId: AIProviderId = "cloudflare") {
  const provider = providerInfo(providerId);
  // GPT-OSS 20B is routed on the Workers AI REST (/ai/run) path used by the
  // Agents SDK provider and supports tool calls at the lower neuron budget.
  // GLM-4.7-Flash 404s on that route (OpenAI-compatible endpoint only), and
  // GPT-OSS 120B stays available as an explicit user selection.
  return provider.models.find((m) => m.id === "@cf/openai/gpt-oss-20b")?.id ?? provider.models[0]?.id ?? "";
}

export function getDefaultImageModel() {
  return [...CLOUDFLARE_IMAGE_MODELS].sort(
    (a, b) => a.qualityRank - b.qualityRank,
  )[0].id;
}

export function estimateChatNeurons(
  providerId: AIProviderId,
  modelId: string,
  inputTokens: number,
  outputTokens: number,
) {
  if (providerId !== "cloudflare") {
    // Non-Cloudflare providers do not use Workers AI Neuron accounting here.
    // Return 0 units rather than inventing provider credits or monetary usage;
    // application request/token guards are separate from upstream quotas.
    return 0;
  }
  const model = CLOUDFLARE_MODELS.find((item) => item.id === modelId);
  if (!model?.inputNeuronsPerMillion || !model.outputNeuronsPerMillion) return 0;
  return Math.max(
    1,
    Math.ceil(
      (inputTokens * model.inputNeuronsPerMillion +
        outputTokens * model.outputNeuronsPerMillion) /
        1_000_000,
    ),
  );
}
