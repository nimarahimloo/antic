import type { Request, Response } from "express";
import crypto from "crypto";
import { recordDiagnosticEvent, scrubDiagnosticText } from "../services/diagnosticEvents.js";

export class HttpError extends Error {
  status: number;
  code: string;
  data?: unknown;

  constructor(
    status: number,
    codeOrMessage: string,
    maybeMessageOrData?: string | unknown,
    maybeData?: unknown,
  ) {
    super(codeOrMessage);
    this.name = "HttpError";
    this.status = status;

    // Backward compatibility: new HttpError(400, "some message")
    // If the second arg looks like a stable code, use it; otherwise auto-generate from status.
    if (Object.values(ErrorCode as Record<string, string>).includes(codeOrMessage)) {
      this.code = codeOrMessage;
      this.message = String(maybeMessageOrData ?? codeOrMessage);
      this.data = maybeData;
    } else {
      this.code = codeForStatus(status);
      this.message = codeOrMessage;
      this.data = maybeMessageOrData;
    }
  }
}

function codeForStatus(status: number): string {
  switch (status) {
    case 400: return ErrorCode.VALIDATION;
    case 401: return ErrorCode.AUTH_REQUIRED;
    case 403: return ErrorCode.FORBIDDEN;
    case 404: return ErrorCode.NOT_FOUND;
    case 409: return ErrorCode.CONFLICT;
    case 422: return ErrorCode.VALIDATION;
    case 429: return ErrorCode.RATE_LIMIT;
    case 502: return ErrorCode.EXTERNAL;
    case 503: return ErrorCode.SERVICE_UNAVAILABLE;
    default: return ErrorCode.INTERNAL;
  }
}

function prismaCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err) {
    return String((err as { code: string }).code);
  }
  return undefined;
}

function resourceMetadataUrl(): string {
  const base = process.env.PUBLIC_BASE_URL || "https://pardehantic.ir";
  return base.replace(/\/$/, "") + "/.well-known/oauth-protected-resource";
}

/** Stable machine-readable error codes shared with the frontend. */
export const ErrorCode = {
  VALIDATION: "VALIDATION_ERROR",
  AUTH_REQUIRED: "AUTH_REQUIRED",
  AUTH_INVALID: "AUTH_INVALID_TOKEN",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  RATE_LIMIT: "RATE_LIMIT_EXCEEDED",
  BAD_REFERENCE: "BAD_REFERENCE",
  DATABASE: "DATABASE_ERROR",
  EXTERNAL: "EXTERNAL_SERVICE_ERROR",
  INTERNAL: "INTERNAL_ERROR",
  NETWORK: "NETWORK_ERROR",
  UPLOAD: "UPLOAD_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  // Generation errors with actionable Persian messages that must reach the
  // client verbatim (not in PERSIAN_MESSAGES, so the custom message is used).
  RENDER_ERROR: "RENDER_ERROR",
  // AI provider connection errors (invalid key, missing account, upstream
  // catalog failure) — messages are written for the admin and shown verbatim.
  PROVIDER_ERROR: "PROVIDER_ERROR",
} as const;

/** Human-readable Persian messages for stable codes. */
const PERSIAN_MESSAGES: Record<string, string> = {
  [ErrorCode.VALIDATION]: "دادهٔ ارسالی نامعتبر است.",
  [ErrorCode.AUTH_REQUIRED]: "برای این عملیات وارد سیستم شوید.",
  [ErrorCode.AUTH_INVALID]: "توکن احراز هویت نامعتبر یا منقضی شده است.",
  [ErrorCode.FORBIDDEN]: "شما دسترسی به این عملیات را ندارید.",
  [ErrorCode.NOT_FOUND]: "موارد مورد نظر یافت نشد.",
  [ErrorCode.CONFLICT]: "این مورد قبلاً ثبت شده است (تکراری).",
  [ErrorCode.BAD_REFERENCE]: "ارجاع نامعتبر به رکورد دیگر.",
  [ErrorCode.DATABASE]: "خطا در دسترسی به دیتابیس.",
  [ErrorCode.EXTERNAL]: "خطا در سرویس خارجی.",
  [ErrorCode.INTERNAL]: "خطای داخلی سرور.",
  [ErrorCode.NETWORK]: "خطا در برقراری ارتباط شبکه.",
  [ErrorCode.UPLOAD]: "بارگذاری فایل ناموفق بود.",
  [ErrorCode.SERVICE_UNAVAILABLE]: "سرویس در دسترس نیست.",
};

function persianMessage(code: string, fallback: string): string {
  return PERSIAN_MESSAGES[code] || fallback;
}

function generateRequestId(): string {
  return crypto.randomUUID();
}

function safeLogDetails(err: unknown): Record<string, unknown> {
  if (!err || typeof err !== "object") return {};
  const e = err as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof e.name === "string") out.name = e.name;
  if (typeof e.code === "string") out.code = e.code;
  if (typeof e.message === "string") out.message = scrubDiagnosticText(e.message, 2_000) || "[empty error message]";
  if (typeof e.status === "number") out.status = e.status;
  return out;
}

function captureRuntimeError(
  err: unknown,
  requestId: string,
  statusCode: number,
  kind = "http_error",
  request?: Request,
) {
  const error = err instanceof Error ? err : new Error(String(err));
  void recordDiagnosticEvent({
    source: "backend",
    kind,
    errorType: error.name,
    message: error.message,
    stack: error.stack,
    route: request?.originalUrl || request?.path || null,
    method: request?.method || null,
    statusCode,
    requestId,
    userAgent: request?.get("user-agent") || null,
  }).catch((diagnosticError) => {
    const message = diagnosticError instanceof Error ? diagnosticError.message : "unknown error";
    console.error("Failed to persist diagnostic event", scrubDiagnosticText(message, 1_000) || "unknown error");
  });
}

export function sendError(res: Response, err: unknown) {
  const requestId = generateRequestId();
  const request = (res as Response & { req?: Request }).req;
  res.set("X-Request-Id", requestId);

  // ---- HttpError (explicit application errors) ----
  if (err instanceof HttpError) {
    if (err.status >= 500) captureRuntimeError(err, requestId, err.status, "http_error", request);
    if (err.status === 401) {
      res.set(
        "WWW-Authenticate",
        `Bearer realm="pardehantic", resource_metadata="${resourceMetadataUrl()}"`
      );
    }
    const body: Record<string, unknown> = {
      error: persianMessage(err.code, err.message),
      code: err.code,
      requestId,
    };
    if (err.data !== undefined) body.extra_data = err.data;
    return res.status(err.status).json(body);
  }

  // ---- Prisma unique constraint ----
  const code = prismaCode(err);
  if (code === "P2002") {
    return res.status(409).json({
      error: persianMessage(ErrorCode.CONFLICT, "رکورد تکراری است (unique constraint)."),
      code: ErrorCode.CONFLICT,
      requestId,
    });
  }
  if (code === "P2025") {
    return res.status(404).json({
      error: persianMessage(ErrorCode.NOT_FOUND, "رکورد پیدا نشد."),
      code: ErrorCode.NOT_FOUND,
      requestId,
    });
  }
  if (code === "P2003") {
    return res.status(400).json({
      error: persianMessage(ErrorCode.BAD_REFERENCE, "ارجاع نامعتبر به رکورد دیگر."),
      code: ErrorCode.BAD_REFERENCE,
      requestId,
    });
  }

  // ---- Prisma validation error ----
  if (err && typeof err === "object" && "name" in err) {
    const name = String((err as { name: string }).name);
    if (name === "PrismaClientValidationError") {
      console.error("Prisma validation error", {
        requestId,
        ...safeLogDetails(err),
      });
      captureRuntimeError(err, requestId, 400, "prisma_validation", request);
      return res.status(400).json({
        error: persianMessage(ErrorCode.VALIDATION, "دادهٔ ارسالی با مدل دیتابیس سازگار نیست."),
        code: ErrorCode.VALIDATION,
        requestId,
      });
    }
  }

  // ---- Unknown internal error ----
  console.error("Internal server error", {
    requestId,
    ...safeLogDetails(err),
  });
  captureRuntimeError(err, requestId, 500, "http_error", request);
  return res.status(500).json({
    error: persianMessage(ErrorCode.INTERNAL, "Internal server error"),
    code: ErrorCode.INTERNAL,
    requestId,
  });
}
