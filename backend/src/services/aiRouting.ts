/**
 * AI provider routing layer — automatic failover, health checks, circuit breakers,
 * and static-allowlist route selection for the Pardeh Antic AI Workspace.
 *
 * Design goals:
 *  - Route only to explicitly enabled providers and reviewed model allowlists.
 *  - On retryable errors or unhealthy routes, continue to the next eligible candidate.
 *  - Provider quotas and billing remain upstream controls; local usage limits are
 *    not provider-level or organization-wide billing caps.
 *  - Circuit breakers trip on repeated failures and auto-recover after a cooldown.
 *  - Conversation context (stored messages) is preserved across failover because
 *      the backend re-sends the full message history to whichever provider is selected.
 */
import { HttpError } from "../lib/errors.js";
import {
  listAIProviders,
  getAIModelInfo,
  getAIImageModelInfo,
  type AIProviderId,
  type AIModelInfo,
  type AIImageModelInfo,
} from "./aiProviders.js";

/** A routable candidate: a specific provider + model. */
export type AIRouteCandidate = {
  providerId: AIProviderId;
  modelId: string;
  model: AIModelInfo;
  label: string;
  supportsReferences?: boolean;
  maxReferences?: number;
  /** Image routes only: lower is a higher-quality free model. */
  qualityRank?: number;
};

/* ─────────────────────────── circuit breaker ─────────────────────────── */

interface CircuitBreakerState {
  failures: number;
  lastFailure: number | null;
  cooldownUntil: number | null;
}

const FAILURE_THRESHOLD = 3;
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes before auto-recovery probe

const breakers = new Map<string, CircuitBreakerState>();

function breakerKey(providerId: AIProviderId, modelId: string) {
  return `${providerId}:${modelId}`;
}

function getBreaker(providerId: AIProviderId, modelId: string): CircuitBreakerState {
  const key = breakerKey(providerId, modelId);
  let state = breakers.get(key);
  if (!state) {
    state = { failures: 0, lastFailure: null, cooldownUntil: null };
    breakers.set(key, state);
  }
  return state;
}

function isBreakerOpen(state: CircuitBreakerState): boolean {
  const now = Date.now();
  // Still in cooldown → closed (unavailable).
  if (state.cooldownUntil && now < state.cooldownUntil) return true;
  // Cooldown expired → allow one probe (half-open): clear cooldown so a single
  // request can test recovery. If it fails, the breaker trips again.
  if (state.cooldownUntil && now >= state.cooldownUntil && state.failures >= FAILURE_THRESHOLD) {
    state.cooldownUntil = null;
    return false;
  }
  return state.failures >= FAILURE_THRESHOLD;
}

function recordBreakerSuccess(providerId: AIProviderId, modelId: string) {
  const state = getBreaker(providerId, modelId);
  state.failures = 0;
  state.lastFailure = null;
  state.cooldownUntil = null;
}

function recordBreakerFailure(providerId: AIProviderId, modelId: string) {
  const state = getBreaker(providerId, modelId);
  state.failures++;
  state.lastFailure = Date.now();
  if (state.failures >= FAILURE_THRESHOLD) {
    state.cooldownUntil = Date.now() + COOLDOWN_MS;
  }
}

/* ─────────────────────────── candidate selection ─────────────────────────── */

/** Priority-ordered free-safe chat providers and gateways. Only explicitly
 *  enabled providers and their static free-model allowlists are eligible.
 *
 * Cloudflare Workers AI first (verified end-to-end: chat with tools, image
 * generation, embeddings probes — the panel credential is validated at
 * startup and again on save, so a dead token/account pair cannot silently
 * become the Auto leg again). NVIDIA NIM is the always-available fallback;
 * the circuit breaker skips any leg whose stream actually fails. */
const CHAT_PROVIDER_PRIORITY: AIProviderId[] = [
  "cloudflare",
  "nvidia",
  "vercel",
  "google",
  "groq",
  "openrouter",
];

export { CHAT_PROVIDER_PRIORITY };

function candidateFromModel(
  providerId: AIProviderId,
  model: AIModelInfo,
): AIRouteCandidate {
  return {
    providerId,
    modelId: model.id,
    model,
    label: `${providerId}:${model.id}`,
  };
}

export function getChatCandidates({
  requireTools = false,
}: { requireTools?: boolean } = {}): AIRouteCandidate[] {
  const providers = listAIProviders();
  const configured = new Map(
    providers.filter((p) => p.configured).map((p) => [p.id, p]),
  );

  const candidates: AIRouteCandidate[] = [];

  for (const providerId of CHAT_PROVIDER_PRIORITY) {
    const provider = configured.get(providerId);
    if (!provider) continue; // not configured → skip, never fall back to unconfigured
    for (const model of provider.models) {
      if (requireTools && !model.supportsTools) continue;
      candidates.push(candidateFromModel(providerId, model));
    }
  }

  return candidates;
}

/** Free image routing is quality-first across providers: the best-ranked
 * configured model is attempted first, then the next one on failure.
 * Reference-image editing only uses models that explicitly support references. */
export function getImageCandidates({ requireReferences = false }: { requireReferences?: boolean } = {}): AIRouteCandidate[] {
  const providers = listAIProviders();
  const priority: AIProviderId[] = ["cloudflare", "nvidia"];
  const providerOrder = new Map(priority.map((id, index) => [id, index]));
  const configured = new Map(providers.filter((p) => p.configured).map((p) => [p.id, p]));
  const candidates: AIRouteCandidate[] = [];
  for (const providerId of priority) {
    const provider = configured.get(providerId);
    if (!provider) continue;
    for (const imageModel of provider.imageModels) {
      if (requireReferences && !imageModel.supportsReferences) continue;
      candidates.push({
        providerId,
        modelId: imageModel.id,
        model: { id: imageModel.id, label: imageModel.label, supportsTools: false },
        label: `${providerId}:${imageModel.id}`,
        supportsReferences: imageModel.supportsReferences,
        maxReferences: imageModel.maxReferences,
        qualityRank: imageModel.qualityRank,
      });
    }
  }
  // Quality rank is global across providers; provider priority only breaks ties.
  candidates.sort((a, b) => {
    const rankDiff =
      (a.qualityRank ?? Number.MAX_SAFE_INTEGER) -
      (b.qualityRank ?? Number.MAX_SAFE_INTEGER);
    if (rankDiff !== 0) return rankDiff;
    return (providerOrder.get(a.providerId) ?? 99) - (providerOrder.get(b.providerId) ?? 99);
  });
  return candidates;
}

/* ─────────────────────────── routing with failover ─────────────────────────── */

export type AIRouteError = {
  providerId: AIProviderId;
  modelId: string;
  message: string;
  status?: number;
  retryable: boolean;
};

/**
 * Select the best available chat candidate, considering:
 *   - provider configured status
 *   - circuit breaker (open breakers are skipped)
 *   - capability (tools required or not)
 *   - configured static allowlists, requested capability, and circuit-breaker health
 *
 * Provider-side quotas are not queried here; application usage limits are enforced
 * by the route layer and do not guarantee upstream billing limits.
 *
 * Returns an ordered list so the caller can attempt failover.
 */
export function selectChatRoute({
  requireTools = false,
}: { requireTools?: boolean } = {}): {
  candidates: AIRouteCandidate[];
  primary: AIRouteCandidate | null;
} {
  const candidates = getChatCandidates({ requireTools });

  // Filter out providers whose circuit breaker is open.
  const healthy = candidates.filter((c) => {
    const state = getBreaker(c.providerId, c.modelId);
    return !isBreakerOpen(state);
  });

  const primary = healthy[0] || null;
  return { candidates: healthy, primary };
}

export function selectImageRoute({ requireReferences = false }: { requireReferences?: boolean } = {}): {
  candidates: AIRouteCandidate[];
  primary: AIRouteCandidate | null;
} {
  const candidates = getImageCandidates({ requireReferences });
  const healthy = candidates.filter((c) => {
    const state = getBreaker(c.providerId, c.modelId);
    return !isBreakerOpen(state);
  });
  const primary = healthy[0] || null;
  return { candidates: healthy, primary };
}

/**
 * Classify a provider error as retryable (should trigger failover) or fatal.
 * Retryable: 429 (rate limit), 402 (credits/quota exhausted), 503 (unavailable),
 * 500+ transient, ECONNREFUSED/ETIMEDOUT (network), ECONNRESET.
 * Fatal: 400 (bad request), 401 (unauthorized), 403 (forbidden), 404 (model not found).
 */
export function classifyProviderError(
  providerId: AIProviderId,
  modelId: string,
  error: unknown,
): AIRouteError {
  let status: number | undefined;
  let message = "Unknown provider error";
  let retryable = false;

  if (error instanceof HttpError) {
    status = error.status;
    message = error.message;
  } else if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;
    if (typeof e.status === "number") status = e.status;
    if (typeof e.message === "string") message = e.message;
    if (e.name === "AbortError" || e.name === "TimeoutError") {
      retryable = true;
    }
    if (typeof e.code === "string") {
      // Node network errors
      const code = e.code as string;
      if (
        code === "ECONNREFUSED" ||
        code === "ETIMEDOUT" ||
        code === "ECONNRESET" ||
        code === "ENOTFOUND"
      ) {
        retryable = true;
      }
    }
  }

  if (status) {
    if (status === 429 || status === 402 || status === 503) retryable = true;
    else if (status >= 500 && status < 600) retryable = true;
    else retryable = false;
  }

  return { providerId, modelId, message, status, retryable };
}

/**
 * Mark a provider/model as failed. Trips the circuit breaker after threshold.
 */
export function recordProviderFailure(providerId: AIProviderId, modelId: string) {
  recordBreakerFailure(providerId, modelId);
}

/**
 * Mark a provider/model as healthy. Resets the circuit breaker.
 */
export function recordProviderSuccess(providerId: AIProviderId, modelId: string) {
  recordBreakerSuccess(providerId, modelId);
}

/**
 * Get circuit-breaker status for all candidates (for diagnostics / admin UI).
 */
export function getBreakerStatus(): Array<{
  providerId: AIProviderId;
  modelId: string;
  failures: number;
  cooldownUntil: string | null;
  isOpen: boolean;
}> {
  const result: Array<{
    providerId: AIProviderId;
    modelId: string;
    failures: number;
    cooldownUntil: string | null;
    isOpen: boolean;
  }> = [];
  for (const [key, state] of breakers) {
    const [providerId, modelId] = key.split(":") as [AIProviderId, string];
    result.push({
      providerId,
      modelId,
      failures: state.failures,
      cooldownUntil: state.cooldownUntil
        ? new Date(state.cooldownUntil).toISOString()
        : null,
      isOpen: isBreakerOpen(state),
    });
  }
  return result;
}
