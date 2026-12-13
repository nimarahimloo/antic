import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { prisma } from "../lib/prisma.js";
import type { AIProviderId } from "./aiProviders.js";

/**
 * Panel-entered AI provider credentials.
 *
 * Keys entered in /admin/model-connections are stored encrypted (AES-256-GCM)
 * in AIProviderCredential and mirrored into an in-memory cache so the existing
 * synchronous provider getters stay synchronous. When no panel row exists for
 * a provider, the env-var key (e.g. GROQ_API_KEY) remains the fallback and
 * the AI_ENABLE_* flag governs enablement — exactly as before this module.
 */

export interface StoredProviderCredential {
  apiKey: string;
  accountId: string | null;
  enabled: boolean;
}

const cache = new Map<AIProviderId, StoredProviderCredential>();
let warnedAboutFallbackSecret = false;

function credentialSecret(): string {
  const secret =
    process.env.AI_CREDENTIALS_SECRET?.trim() || process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (!warnedAboutFallbackSecret) {
    warnedAboutFallbackSecret = true;
    console.warn(
      "[ai-credentials] AI_CREDENTIALS_SECRET/JWT_SECRET is not set; panel-entered provider keys use a development-only fallback secret. Set a real secret in production.",
    );
  }
  return "antic-local-dev-credential-secret-change-in-production";
}

function encryptionKey(): Buffer {
  return createHash("sha256").update(credentialSecret()).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), data.toString("base64")].join(":");
}

export function decryptSecret(payload: string): string | null {
  try {
    const [version, ivB64, tagB64, dataB64] = payload.split(":");
    if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(ivB64, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

export function maskKeyHint(apiKey: string): string {
  const trimmed = apiKey.trim();
  return trimmed.length > 4 ? `••••${trimmed.slice(-4)}` : "••••";
}

/** Env-var fallback keys (mirrors the getters in aiProviders.ts). */
export function envProviderApiKey(providerId: AIProviderId): string | undefined {
  const values: Record<AIProviderId, string | undefined> = {
    cloudflare: process.env.CLOUDFLARE_API_TOKEN?.trim() || undefined,
    google: process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || undefined,
    nvidia: process.env.NVIDIA_API_KEY?.trim() || undefined,
    openrouter: process.env.OPENROUTER_API_KEY?.trim() || undefined,
    groq: process.env.GROQ_API_KEY?.trim() || undefined,
    vercel: process.env.VERCEL_AI_GATEWAY_API_KEY?.trim() || undefined,
  };
  return values[providerId];
}

export function envCloudflareAccountId(): string | undefined {
  return process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || undefined;
}

/** Load all panel credentials into the in-memory cache. Call once at startup. */
export async function initProviderCredentials(): Promise<number> {
  const rows = await prisma.aIProviderCredential.findMany();
  cache.clear();
  for (const row of rows) {
    const providerId = row.providerId as AIProviderId;
    const apiKey = decryptSecret(row.apiKeyEncrypted);
    if (!apiKey) continue;
    cache.set(providerId, {
      apiKey,
      accountId: row.accountId,
      enabled: row.enabled,
    });
  }

  // Non-blocking startup sanity check so a wrong Account ID / under-scoped
  // token shows up in the server log immediately instead of as a route
  // not-found (7003) deep inside the first chat/image request.
  const cloudflare = resolveCloudflareCredentials();
  if (cloudflare.accountId && cloudflare.apiToken) {
    const { accountId, apiToken } = cloudflare;
    void validateCloudflareCredential(accountId, apiToken).then((result) => {
      if (result.ok) {
        console.log(
          `[ai-credentials] Cloudflare Workers AI credential valid for account ${accountId} (key hint ${maskKeyHint(apiToken)})`,
        );
      } else {
        console.warn(
          `[ai-credentials] Cloudflare Workers AI credential check failed (HTTP ${result.status ?? "network"}, code ${result.errorCode ?? "-"}): ${result.message ?? "unknown error"}. Verify the token has Workers AI Read permission and belongs to this Account ID in «اتصال مدل‌های AI».`,
        );
      }
    });
  }

  return cache.size;
}

export function getStoredCredential(
  providerId: AIProviderId,
): StoredProviderCredential | undefined {
  return cache.get(providerId);
}

/** Effective API key: panel-entered key wins, env var is the fallback. */
export function resolveProviderApiKey(providerId: AIProviderId): string | undefined {
  return cache.get(providerId)?.apiKey || envProviderApiKey(providerId);
}

/**
 * Effective enablement: a panel row's flag wins when present; otherwise the
 * caller-supplied env-flag result decides (keeps pre-panel behavior/tests).
 */
export function resolveProviderEnabled(
  providerId: AIProviderId,
  envEnabled: boolean,
): boolean {
  const stored = cache.get(providerId);
  return stored ? stored.enabled : envEnabled;
}

export function storedKeyHint(providerId: AIProviderId): string | null {
  const key = cache.get(providerId)?.apiKey;
  return key ? maskKeyHint(key) : null;
}

export function storedAccountId(providerId: AIProviderId): string | null {
  if (providerId !== "cloudflare") return null;
  return cache.get(providerId)?.accountId ?? envCloudflareAccountId() ?? null;
}

/** Cloudflare account/token resolution shared by Workers AI + image jobs. */
export function resolveCloudflareCredentials(): {
  accountId?: string;
  apiToken?: string;
} {
  const stored = cache.get("cloudflare");
  return {
    accountId: stored?.accountId || envCloudflareAccountId(),
    apiToken: stored?.apiKey || envProviderApiKey("cloudflare"),
  };
}

export interface CloudflareValidation {
  ok: boolean;
  status?: number;
  errorCode?: string | number;
  message?: string;
}

/**
 * Live-check a Cloudflare account/token pair against Workers AI without
 * running inference (no quota cost): the models-search endpoint requires
 * the token to belong to the account and hold Workers AI Read. Account API
 * tokens (cfat_…) cannot use /user/tokens/verify, so this is the reliable
 * probe for both token kinds. Never logs the token itself.
 */
export async function validateCloudflareCredential(
  accountId: string,
  apiToken: string,
): Promise<CloudflareValidation> {
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/models/search?task=Text%20Generation&per_page=1`,
      {
        headers: { Authorization: `Bearer ${apiToken}` },
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (res.ok) return { ok: true, status: res.status };
    let errorCode: string | number | undefined;
    let message: string | undefined;
    try {
      const payload = (await res.json()) as {
        errors?: Array<{ code?: string | number; message?: string }>;
      };
      errorCode = payload.errors?.[0]?.code;
      message = payload.errors?.[0]?.message;
    } catch {
      // Non-JSON error body: status alone is enough for diagnostics.
    }
    return { ok: false, status: res.status, errorCode, message };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "network error",
    };
  }
}

export async function saveProviderCredential(input: {
  providerId: AIProviderId;
  apiKey: string;
  accountId?: string | null;
  enabled?: boolean;
}): Promise<{ keyHint: string }> {
  const apiKey = input.apiKey.trim();
  const accountId =
    input.providerId === "cloudflare"
      ? input.accountId?.trim() || null
      : null;
  const enabled = input.enabled ?? true;
  const encrypted = encryptSecret(apiKey);

  await prisma.aIProviderCredential.upsert({
    where: { providerId: input.providerId },
    create: {
      providerId: input.providerId,
      apiKeyEncrypted: encrypted,
      accountId,
      enabled,
    },
    update: { apiKeyEncrypted: encrypted, accountId, enabled },
  });

  cache.set(input.providerId, { apiKey, accountId, enabled });
  return { keyHint: maskKeyHint(apiKey) };
}

export async function setStoredProviderEnabled(
  providerId: AIProviderId,
  enabled: boolean,
): Promise<void> {
  const existing = cache.get(providerId);
  if (existing) {
    await prisma.aIProviderCredential.update({
      where: { providerId },
      data: { enabled },
    });
    cache.set(providerId, { ...existing, enabled });
    return;
  }

  // No panel row yet: materialize one from the env key so the toggle sticks.
  const envKey = envProviderApiKey(providerId);
  if (!envKey) {
    throw new Error("NO_KEY");
  }
  const accountId =
    providerId === "cloudflare" ? envCloudflareAccountId() ?? null : null;
  await prisma.aIProviderCredential.upsert({
    where: { providerId },
    create: {
      providerId,
      apiKeyEncrypted: encryptSecret(envKey),
      accountId,
      enabled,
    },
    update: { enabled },
  });
  cache.set(providerId, { apiKey: envKey, accountId, enabled });
}

export async function deleteProviderCredential(
  providerId: AIProviderId,
): Promise<void> {
  await prisma.aIProviderCredential.deleteMany({ where: { providerId } });
  cache.delete(providerId);
}

/** Test helper: inject/remove cached credentials without touching the DB. */
export function __setCredentialCacheForTests(
  providerId: AIProviderId,
  value: StoredProviderCredential | undefined,
): void {
  if (value) cache.set(providerId, value);
  else cache.delete(providerId);
}
