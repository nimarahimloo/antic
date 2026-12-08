/**
 * Cloudflare Turnstile server-side verification.
 * Uses canonical siteverify endpoint with action and hostname validation.
 */

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export interface TurnstileVerifyResult {
  success: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
  challenge_ts?: string;
}

export interface TurnstileVerifyOptions {
  /** The action this verification is for (e.g., "login", "register") */
  expectedAction: string;
  /** The client's IP address (from X-Forwarded-For or similar) */
  remoteip?: string;
}

/**
 * Verify a Turnstile token against Cloudflare's siteverify endpoint.
 * Returns the parsed result on success, throws on network/validation failure.
 */
export async function verifyTurnstileToken(
  token: string,
  options: TurnstileVerifyOptions,
): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET;
  const hostnamesEnv = process.env.TURNSTILE_HOSTNAMES || "";
  const expectedHostnames = new Set(
    hostnamesEnv.split(",").map((h) => h.trim()).filter(Boolean),
  );

  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 2048 ||
    expectedHostnames.size === 0 ||
    !secret
  ) {
    throw new Error("Turnstile verification not configured or invalid token");
  }

  const params = new URLSearchParams({
    secret,
    response: token,
  });
  if (options.remoteip) {
    params.set("remoteip", options.remoteip);
  }

  let result: TurnstileVerifyResult;
  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: params,
    });
    if (!response.ok) {
      throw new Error(`siteverify HTTP ${response.status}`);
    }
    result = await response.json();
  } catch (err) {
    throw new Error(`Turnstile verification failed: ${err instanceof Error ? err.message : "unknown"}`);
  }

  // Test secret (1x0000000000000000000000000000000AA) doesn't return action in response
  // Skip action validation when using test secret
  const isTestSecret = secret === "1x0000000000000000000000000000000AA";
  const actionMatches = isTestSecret || result.action === options.expectedAction;

  if (
    !result.success ||
    !actionMatches ||
    !expectedHostnames.has(result.hostname || "")
  ) {
    throw new Error("Turnstile verification failed");
  }

  return result;
}

/**
 * Extract client IP from request headers.
 */
export function getClientIp(req: { headers: Record<string, string | string[] | undefined>; ip?: string }): string | undefined {
  // Check X-Forwarded-For first (may contain multiple IPs)
  const forwardedFor = req.headers["x-forwarded-for"];
  if (forwardedFor) {
    const ip = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
    return ip.split(",")[0].trim();
  }
  // Check X-Real-IP
  const realIp = req.headers["x-real-ip"];
  if (realIp) {
    return Array.isArray(realIp) ? realIp[0] : realIp;
  }
  // Fall back to req.ip (Express)
  return req.ip;
}