import { createHash } from "node:crypto";
import { prisma } from "../lib/prisma.js";

export type DiagnosticEventSource = "frontend" | "backend" | "process";

export interface DiagnosticEventInput {
  source: DiagnosticEventSource;
  kind: string;
  errorType?: string | null;
  message: string;
  stack?: string | null;
  route?: string | null;
  method?: string | null;
  statusCode?: number | null;
  requestId?: string | null;
  userAgent?: string | null;
}

export interface SanitizedDiagnosticEvent extends DiagnosticEventInput {
  fingerprint: string;
}

const REDACTED = "[REDACTED]";

/** Remove common credentials and personal identifiers from free-form diagnostics. */
export function scrubDiagnosticText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const sanitized = value
    .replace(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s"'<>]+/gi, "[DATABASE_URL_REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, `Bearer ${REDACTED}`)
    .replace(/(["']?(?:authorization|cookie|set-cookie|password|passwd|token|secret|api[_-]?key|access[_-]?token|refresh[_-]?token)["']?\s*[:=]\s*["']?)[^"'\s,;&}]+["']?/gi, `$1${REDACTED}`)
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|xox[baprs]-[A-Za-z0-9-]{16,}|AIza[0-9A-Za-z_-]{20,})\b/g, REDACTED)
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}\b/g, REDACTED)
    .replace(/(https?:\/\/[^\s"'<>?#]+)\?[^\s"'<>#]*/gi, "$1?[REDACTED]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, REDACTED);
  return sanitized.slice(0, maxLength) || null;
}

function sanitizeRoute(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  let pathname: string;
  try {
    pathname = new URL(value, "https://antic.invalid").pathname;
  } catch {
    pathname = value.split(/[?#]/, 1)[0] || "/";
  }
  const safeSegments = pathname.split("/").map((segment) => {
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      // Keep the original encoded segment and still apply the token check below.
    }
    if (
      decoded.length > 64 ||
      /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(decoded) ||
      /^[A-Za-z0-9_-]{24,}$/.test(decoded) ||
      /@/.test(decoded)
    ) {
      return ":redacted";
    }
    return decoded.replace(/[\u0000-\u001f]/g, "").replace(/\//g, "%2F");
  });
  return safeSegments.join("/").slice(0, 512) || "/";
}

export function sanitizeDiagnosticEvent(input: DiagnosticEventInput): SanitizedDiagnosticEvent | null {
  const message = scrubDiagnosticText(input.message, 2_000);
  if (!message) return null;

  const stack = scrubDiagnosticText(input.stack, 12_000);
  const route = sanitizeRoute(input.route);
  const method = typeof input.method === "string" && /^[A-Za-z]{3,10}$/.test(input.method)
    ? input.method.toUpperCase()
    : null;
  const statusCode = typeof input.statusCode === "number" && Number.isInteger(input.statusCode) && input.statusCode >= 0 && input.statusCode <= 599
    ? input.statusCode
    : null;
  const kind = /^[A-Za-z0-9_.-]{1,64}$/.test(input.kind) ? input.kind : "runtime_error";
  const errorType = scrubDiagnosticText(input.errorType, 160);
  const requestId = scrubDiagnosticText(input.requestId, 128);
  const userAgent = scrubDiagnosticText(input.userAgent, 256);
  const stackSignature = stack?.split("\n").slice(0, 6).join("\n") || "";
  const fingerprint = createHash("sha256")
    .update([input.source, kind, errorType || "", message, route || "", method || "", statusCode ?? "", stackSignature].join("\n"))
    .digest("hex");

  return {
    source: input.source,
    kind,
    errorType,
    message,
    stack,
    route,
    method,
    statusCode,
    requestId,
    userAgent,
    fingerprint,
  };
}

/** Persist one deduplicated event; repeat failures increment the occurrence counter. */
export async function recordDiagnosticEvent(input: DiagnosticEventInput) {
  const event = sanitizeDiagnosticEvent(input);
  if (!event) return null;

  const now = new Date();
  return prisma.diagnosticEvent.upsert({
    where: { fingerprint: event.fingerprint },
    create: {
      ...event,
      occurrences: 1,
      firstSeenAt: now,
      lastSeenAt: now,
    },
    update: {
      occurrences: { increment: 1 },
      lastSeenAt: now,
      requestId: event.requestId,
      userAgent: event.userAgent,
      statusCode: event.statusCode,
    },
  });
}
