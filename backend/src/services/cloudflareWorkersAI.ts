import { createAI, CloudflareAIError } from "agents/models/ai-sdk";
import { embedMany, rerank, transcribe } from "ai";
import { HttpError } from "../lib/errors.js";
import {
  resolveCloudflareCredentials,
  resolveProviderEnabled,
} from "./providerCredentials.js";

export const WORKERS_AI_MODELS = {
  chat: [
    "@cf/zai-org/glm-4.7-flash",
    "@cf/openai/gpt-oss-20b",
    "@cf/openai/gpt-oss-120b",
  ],
  embeddings: "@cf/qwen/qwen3-embedding-0.6b",
  reranking: "@cf/baai/bge-reranker-base",
  transcription: "@cf/openai/whisper-large-v3-turbo",
} as const;

type WorkersAIProvider = ReturnType<typeof createAI>;

let cachedProvider: WorkersAIProvider | null = null;
let cachedConfiguration = "";

function envFlag(name: string, defaultValue = false): boolean {
  const value = process.env[name]?.trim().toLowerCase();
  if (value === undefined || value === "") return defaultValue;
  return value === "true" || value === "1";
}

export function isWorkersAIEnabled(): boolean {
  const { accountId, apiToken } = resolveCloudflareCredentials();
  return (
    resolveProviderEnabled("cloudflare", envFlag("AI_ENABLE_CLOUDFLARE")) &&
    Boolean(accountId && apiToken)
  );
}

export function isWorkersAIFeatureEnabled(
  feature: "embeddings" | "reranking" | "transcription",
): boolean {
  const flags = {
    embeddings: "AI_ENABLE_WORKERS_AI_EMBEDDINGS",
    reranking: "AI_ENABLE_WORKERS_AI_RERANKING",
    transcription: "AI_ENABLE_WORKERS_AI_TRANSCRIPTION",
  } as const;
  return isWorkersAIEnabled() && envFlag(flags[feature]);
}

export function getWorkersAICapabilities() {
  const enabled = isWorkersAIEnabled();
  return {
    provider: "cloudflare-workers-ai",
    enabled,
    gateway: process.env.CLOUDFLARE_AI_GATEWAY_ID?.trim() || "nvidia-m",
    models: WORKERS_AI_MODELS,
    capabilities: {
      chat: { available: enabled, sdk: "agents/models/ai-sdk" },
      imageGeneration: {
        available: enabled,
        sdk: "existing Workers AI REST integration",
        models: [
          "@cf/black-forest-labs/flux-2-klein-4b",
          "@cf/black-forest-labs/flux-2-klein-9b",
          "@cf/black-forest-labs/flux-2-dev",
        ],
      },
      embeddings: {
        available: isWorkersAIFeatureEnabled("embeddings"),
        enabled: envFlag("AI_ENABLE_WORKERS_AI_EMBEDDINGS"),
        model: WORKERS_AI_MODELS.embeddings,
      },
      reranking: {
        available: isWorkersAIFeatureEnabled("reranking"),
        enabled: envFlag("AI_ENABLE_WORKERS_AI_RERANKING"),
        model: WORKERS_AI_MODELS.reranking,
      },
      transcription: {
        available: isWorkersAIFeatureEnabled("transcription"),
        enabled: envFlag("AI_ENABLE_WORKERS_AI_TRANSCRIPTION"),
        model: WORKERS_AI_MODELS.transcription,
        languages: ["fa", "en"],
      },
      speechGeneration: {
        available: false,
        reason:
          "در کاتالوگ تأییدشدهٔ این پروژه مدل تولید گفتار با پشتیبانی مستند فارسی وجود ندارد؛ مدل‌های انگلیسی/اسپانیایی جایگزین فارسی نمی‌شوند.",
      },
    },
    privacy: {
      collectGatewayLogs: false,
      gatewayCacheTtlSeconds: 0,
    },
    requiredTokenPermissions: ["Workers AI Read"],
    additionalPermissionNote:
      "AI Gateway Run is required when using vendor model objects; this integration uses Workers AI @cf/* model IDs.",
  };
}

function getWorkersAIProvider(): WorkersAIProvider {
  const { accountId, apiToken } = resolveCloudflareCredentials();
  const gateway = process.env.CLOUDFLARE_AI_GATEWAY_ID?.trim() || "nvidia-m";

  if (!resolveProviderEnabled("cloudflare", envFlag("AI_ENABLE_CLOUDFLARE"))) {
    throw new HttpError(503, "Workers AI غیرفعال است؛ از صفحهٔ «اتصال مدل‌های AI» فعالش کنید.");
  }
  if (!accountId || !apiToken) {
    throw new HttpError(503, "توکن و Account ID کلودفلر تنظیم نشده‌اند؛ از صفحهٔ «اتصال مدل‌های AI» وارد کنید.");
  }

  const fingerprint = [accountId, apiToken, gateway].join(":");
  if (!cachedProvider || cachedConfiguration !== fingerprint) {
    cachedProvider = createAI({
      accountId,
      apiToken,
      gateway,
      collectLog: false,
      requestTimeoutMs: 60_000,
    });
    cachedConfiguration = fingerprint;
  }
  return cachedProvider;
}

/** Uses the official Agents SDK provider for Workers AI @cf/* language models. */
export function getWorkersAIChatModel(modelId: string) {
  const provider = getWorkersAIProvider();
  switch (modelId) {
    case "@cf/zai-org/glm-4.7-flash":
      return provider("@cf/zai-org/glm-4.7-flash");
    case "@cf/openai/gpt-oss-20b":
      return provider("@cf/openai/gpt-oss-20b");
    case "@cf/openai/gpt-oss-120b":
      return provider("@cf/openai/gpt-oss-120b");
    default:
      throw new HttpError(400, "مدل Workers AI در فهرست مجاز پروژه وجود ندارد.");
  }
}

export async function embedWorkersAITexts(values: string[]) {
  if (!isWorkersAIFeatureEnabled("embeddings")) {
    throw new HttpError(503, "قابلیت Embeddings غیرفعال است؛ AI_ENABLE_WORKERS_AI_EMBEDDINGS را فعال کنید.");
  }
  const { embeddings } = await embedMany({
    model: getWorkersAIProvider().embedding(WORKERS_AI_MODELS.embeddings),
    values,
  });
  return embeddings;
}

export async function rerankWorkersAIDocuments(
  query: string,
  documents: string[],
  topN = 4,
) {
  if (!isWorkersAIFeatureEnabled("reranking")) {
    throw new HttpError(503, "قابلیت Reranking غیرفعال است؛ AI_ENABLE_WORKERS_AI_RERANKING را فعال کنید.");
  }
  const { rerankedDocuments } = await rerank({
    model: getWorkersAIProvider().reranking(WORKERS_AI_MODELS.reranking),
    query,
    documents,
    topN,
  });

  // AI SDK v7 returns the ranked document strings, not score/index objects.
  // Resolve each occurrence back to the input index without losing duplicates.
  const remainingIndexes = new Map<string, number[]>();
  documents.forEach((document, index) => {
    const indexes = remainingIndexes.get(document) ?? [];
    indexes.push(index);
    remainingIndexes.set(document, indexes);
  });

  return rerankedDocuments.flatMap((document) => {
    const indexes = remainingIndexes.get(document);
    const originalIndex = indexes?.shift();
    return originalIndex === undefined ? [] : [{ originalIndex }];
  });
}

export async function transcribeWorkersAIAudio(
  audio: Uint8Array,
  language = "fa",
) {
  if (!isWorkersAIFeatureEnabled("transcription")) {
    throw new HttpError(503, "قابلیت Transcription غیرفعال است؛ AI_ENABLE_WORKERS_AI_TRANSCRIPTION را فعال کنید.");
  }

  const result = await transcribe({
    model: getWorkersAIProvider().transcription(WORKERS_AI_MODELS.transcription),
    audio,
    providerOptions: {
      cloudflare: {
        language,
        task: "transcribe",
      },
    },
  });

  return {
    text: result.text,
    language: result.language ?? language,
    segments: result.segments?.length ?? 0,
  };
}

/** Safe, structured diagnostics without exposing credentials or user content. */
export function getWorkersAIErrorDetails(error: unknown) {
  if (error instanceof CloudflareAIError) {
    return {
      status: error.status,
      code: error.code,
      model: error.model,
      logId: error.logId,
    };
  }
  return null;
}
