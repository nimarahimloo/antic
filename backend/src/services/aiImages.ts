import path from "path";
import sharp from "sharp";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";
import { getAIImageModelInfo, type AIProviderId } from "./aiProviders.js";
import {
  getPrivateAIFile,
  readPrivateAIFile,
  savePrivateAIFile,
  serializeAIFile,
} from "./aiFiles.js";
import { classifyProviderError, recordProviderFailure, recordProviderSuccess } from "./aiRouting.js";
import { completeAIUsage, reserveAIUsage } from "./aiUsage.js";
import { resolveCloudflareCredentials } from "./providerCredentials.js";

const CLOUDFLARE_AI_ROOT = "https://api.cloudflare.com/client/v4";
const IMAGE_JOB_DEADLINE_MS = 230_000;

function cloudflareCredentials() {
  const { accountId, apiToken } = resolveCloudflareCredentials();
  if (!accountId || !apiToken) throw new HttpError(503, "توکن و Account ID کلودفلر تنظیم نشده‌اند؛ از صفحهٔ «اتصال مدل‌های AI» وارد کنید.");
  return { accountId, apiToken };
}
function nvidiaCredentials() {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  if (!apiKey) throw new HttpError(503, "NVIDIA_API_KEY تنظیم نشده است.");
  return { apiKey };
}
function cosmosResolution(width: number, height: number) {
  const ratio = width / height;
  const choices = [{ ratio: 1, suffix: "1_1" }, { ratio: 16/9, suffix: "16_9" }, { ratio: 9/16, suffix: "9_16" }, { ratio: 4/3, suffix: "4_3" }, { ratio: 3/4, suffix: "3_4" }];
  const closest = choices.reduce((best, current) => Math.abs(current.ratio-ratio) < Math.abs(best.ratio-ratio) ? current : best);
  return `720_${closest.suffix}`;
}

function normaliseDimension(value: number, fallback: number) {
  const bounded = Math.min(Math.max(Math.floor(value || fallback), 256), 1920);
  return Math.max(256, Math.round(bounded / 32) * 32);
}

function outputTiles(width: number, height: number) {
  return Math.ceil(width / 512) * Math.ceil(height / 512);
}

export function estimateImageQuotaUnits(input: {
  modelId: string;
  width: number;
  height: number;
  referenceCount: number;
  steps: number;
}) {
  const tiles = outputTiles(input.width, input.height);
  if (input.modelId.endsWith("flux-2-klein-4b")) {
    return Math.ceil(tiles * 26.05 + input.referenceCount * 5.37);
  }
  if (input.modelId.endsWith("flux-2-klein-9b")) {
    const megapixels = (input.width * input.height) / 1_000_000;
    const output = 1_363.64 + Math.max(0, megapixels - 1) * 181.82;
    const inputUnits =
      input.referenceCount * ((511 * 511 * 181.82) / 1_000_000);
    return Math.ceil(output + inputUnits);
  }
  return Math.ceil(
    tiles * input.steps * 37.5 +
      input.referenceCount * input.steps * 18.75,
  );
}

function detectMimeType(buffer: Buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return "image/png";
}

function extractBase64(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  if (root.success === false) {
    const errors = Array.isArray(root.errors) ? root.errors : [];
    const message = errors
      .map((item) =>
        item && typeof item === "object" && "message" in item
          ? String((item as { message: unknown }).message)
          : "",
      )
      .filter(Boolean)
      .join("؛ ");
    throw new HttpError(502, message || "ارائه‌دهندهٔ تولید تصویر درخواست را رد کرد.");
  }

  if (typeof root.b64_image === "string" && root.b64_image.length) return root.b64_image;
  const result = root.result;
  if (typeof result === "string") {
    return result.includes(",") ? result.slice(result.indexOf(",") + 1) : result;
  }
  if (!result || typeof result !== "object") return null;
  const record = result as Record<string, unknown>;
  if (typeof record.image === "string") {
    return record.image.includes(",")
      ? record.image.slice(record.image.indexOf(",") + 1)
      : record.image;
  }
  if (Array.isArray(record.images) && record.images.length) {
    const first = record.images[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object" && "image" in first) {
      const image = (first as { image: unknown }).image;
      if (typeof image === "string") return image;
    }
  }
  return null;
}

async function prepareReference(buffer: Buffer) {
  try {
    const resized = await sharp(buffer)
      .rotate()
      .resize({
        width: 511,
        height: 511,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 90 })
      .toBuffer();
    return resized;
  } catch {
    throw new HttpError(400, "یکی از تصاویر مرجع قابل پردازش نیست.");
  }
}

export async function generateWorkspaceImage(input: {
  userId: string;
  conversationId?: string | null;
  prompt: string;
  modelCandidates: Array<{ providerId: AIProviderId; modelId: string }>;
  referenceFileIds: string[];
  width: number;
  height: number;
  steps?: number;
  guidance?: number;
  requestKey?: string | null;
  deadlineAt?: number;
}) {
  const prompt = input.prompt.trim();
  if (!prompt) throw new HttpError(400, "متن درخواست تصویر الزامی است.");
  if (prompt.length > 4_000) {
    throw new HttpError(400, "متن درخواست تصویر حداکثر ۴۰۰۰ نویسه است.");
  }
  if (input.referenceFileIds.length > 4) {
    throw new HttpError(400, "حداکثر چهار تصویر مرجع مجاز است.");
  }

  if (input.requestKey) {
    const existing = await prisma.aIFile.findFirst({
      where: { userId: input.userId, requestKey: input.requestKey },
    });
    if (existing) {
      return { file: serializeAIFile(existing), reused: true };
    }
  }

  // Prepare references once (shared across all model candidates).
  const references: Buffer[] = [];
  for (const fileId of input.referenceFileIds) {
    const file = await getPrivateAIFile(input.userId, fileId);
    if (!file.mimeType.startsWith("image/")) {
      throw new HttpError(400, "فقط تصویر می‌تواند به‌عنوان مرجع استفاده شود.");
    }
    references.push(await prepareReference(await readPrivateAIFile(file)));
  }

  const width = normaliseDimension(input.width, 1024);
  const height = normaliseDimension(input.height, 1024);
  const guidance = Math.min(Math.max(Number(input.guidance || 3.5), 0), 10);

  let lastError: unknown = null;
  const exhaustedProviders = new Set<AIProviderId>();
  const deadlineAt = input.deadlineAt ?? Date.now() + IMAGE_JOB_DEADLINE_MS;

  for (const candidate of input.modelCandidates) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0) throw new HttpError(504, "مهلت تولید تصویر به پایان رسید.");
    const { providerId, modelId } = candidate;
    if (exhaustedProviders.has(providerId)) continue;
    const model = getAIImageModelInfo(providerId, modelId);
    const steps = providerId === "cloudflare" && modelId.endsWith("flux-2-dev")
      ? Math.min(Math.max(Math.floor(input.steps || 8), 1), 20)
      : providerId === "nvidia"
        ? Math.min(Math.max(Math.floor(input.steps || 35), 1), 100)
        : 4;
    const estimatedUnits = providerId === "cloudflare"
      ? estimateImageQuotaUnits({ modelId, width, height, referenceCount: references.length, steps })
      : 0;

    let usage;
    try {
      usage = await reserveAIUsage({ userId: input.userId, provider: providerId, model: modelId, operation: "image", estimatedUnits });
    } catch (error) {
      const data = error instanceof HttpError && error.data && typeof error.data === "object"
        ? error.data as Record<string, unknown> : null;
      if (error instanceof HttpError && error.status === 429) {
        if (!data?.provider) throw error;
        exhaustedProviders.add(providerId);
      }
      lastError = error;
      recordProviderFailure(providerId, modelId);
      continue;
    }

    let upstreamStatus: number | undefined;
    let upstreamRayId: string | null = null;

    try {
      let response: Response;
      if (providerId === "cloudflare") {
        const { accountId, apiToken } = cloudflareCredentials();
        const form = new FormData();
        form.append("prompt", prompt);
        form.append("width", String(width));
        form.append("height", String(height));
        form.append("guidance", String(guidance));
        if (modelId.endsWith("flux-2-dev")) form.append("steps", String(steps));
        references.forEach((buffer, index) => form.append(
          `input_image_${index}`,
          new Blob([new Uint8Array(buffer)], { type: "image/jpeg" }),
          `reference-${index}.jpg`,
        ));
        response = await fetch(`${CLOUDFLARE_AI_ROOT}/accounts/${accountId}/ai/run/${modelId}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${apiToken}` },
          body: form,
          signal: AbortSignal.timeout(Math.min(120_000, remainingMs)),
        });
      } else if (providerId === "nvidia" && modelId === "nvidia/cosmos3-nano") {
        if (references.length) throw new HttpError(400, "مدل NVIDIA Cosmos تصویر مرجع نمی‌پذیرد؛ برای ویرایش تصویر مرجع از مدل Cloudflare FLUX استفاده کنید.");
        const { apiKey } = nvidiaCredentials();
        response = await fetch("https://ai.api.nvidia.com/v1/cosmos/nvidia/cosmos3-nano", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            model_mode: "text2image",
            prompt,
            resolution: cosmosResolution(width, height),
            num_inference_steps: steps,
            guidance_scale: Math.min(Math.max(guidance, 1), 7),
          }),
          signal: AbortSignal.timeout(Math.min(180_000, remainingMs)),
        });
      } else {
        throw new HttpError(400, "ارائه‌دهندهٔ تولید تصویر پشتیبانی نمی‌شود.");
      }
      upstreamStatus = response.status;
      upstreamRayId = response.headers.get("cf-ray");
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const root =
          payload && typeof payload === "object"
            ? (payload as Record<string, unknown>)
            : null;
        const errors = Array.isArray(root?.errors)
          ? root.errors
              .map((item) => {
                if (!item || typeof item !== "object") return "";
                const error = item as Record<string, unknown>;
                const code =
                  typeof error.code === "string" ||
                  typeof error.code === "number"
                    ? String(error.code)
                    : "";
                const message =
                  typeof error.message === "string"
                    ? error.message.slice(0, 240)
                    : "";
                return [code, message].filter(Boolean).join(": ");
              })
              .filter(Boolean)
              .slice(0, 5)
          : [];

        console.error("[AI image] Provider rejected request", { providerId, modelId, status: upstreamStatus, rayId: upstreamRayId, errors });
        throw new HttpError(response.status >= 500 ? 502 : response.status, `${providerId} image API returned HTTP ${response.status}.`);
      }

      const base64 = extractBase64(payload);
      if (!base64) {
        throw new HttpError(502, `${providerId} پاسخ تصویری معتبر برنگرداند.`);
      }

      const bytes = Buffer.from(base64, "base64");
      if (!bytes.length || bytes.length > 20 * 1024 * 1024) {
        throw new HttpError(502, "فایل تصویر دریافتی معتبر نیست.");
      }
      const mimeType = detectMimeType(bytes);
      const outputMetadata = await sharp(bytes).metadata().catch(() => null);
      const outputWidth = outputMetadata?.width || width;
      const outputHeight = outputMetadata?.height || height;
      const extension =
        mimeType === "image/jpeg"
          ? ".jpg"
          : mimeType === "image/webp"
            ? ".webp"
            : ".png";
      const file = await savePrivateAIFile({
        userId: input.userId,
        conversationId: input.conversationId,
        kind: "output",
        originalName: `ai-${Date.now()}${extension}`,
        mimeType,
        buffer: bytes,
        provider: providerId,
        model: modelId,
        prompt,
        requestKey: input.requestKey || null,
        metadata: {
          width: outputWidth,
          height: outputHeight,
          steps,
          guidance,
          referenceCount: references.length,
          estimatedQuotaUnits: estimatedUnits,
        },
      });

      await completeAIUsage(usage.id, {
        status: "success",
        units: estimatedUnits,
      });
      recordProviderSuccess(providerId, modelId);
      return { file: serializeAIFile(file), reused: false, provider: providerId, model: model.id, width: outputWidth, height: outputHeight, estimatedQuotaUnits: estimatedUnits };
    } catch (error) {
      await completeAIUsage(usage.id, {
        status: "error",
        errorCode: error instanceof HttpError ? String(error.status) : "provider_error",
      });
      recordProviderFailure(providerId, modelId);
      lastError = error;

      const classified = classifyProviderError(providerId, modelId, error);
      if (classified.status === 429 || classified.status === 402 || classified.status === 503) {
        exhaustedProviders.add(providerId);
      }
      if ((classified.status !== undefined && classified.status >= 500) ||
        (error && typeof error === "object" &&
          ["AbortError", "TimeoutError"].includes(String((error as { name?: unknown }).name)))) {
        exhaustedProviders.add(providerId);
      }
      console.error("[AI image] Provider attempt failed", {
        providerId,
        modelId,
        upstreamStatus,
        rayId: upstreamRayId,
        status: classified.status,
        retryable: classified.retryable,
        message:
          error instanceof Error
            ? error.message.slice(0, 300)
            : "Unknown provider error",
      });

      // Retry transient failures with the next configured free provider/model.
      // Invalid requests and auth failures stay fatal.
      if (!classified.retryable) throw error;
      continue;
    }

  }

  // All candidates exhausted.
  if (lastError instanceof HttpError) throw lastError;
  throw new HttpError(502, "تولید تصویر با هیچ‌یک از ارائه‌دهندگان فعال انجام نشد.");
}
