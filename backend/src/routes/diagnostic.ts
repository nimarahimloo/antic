import { Router, type NextFunction, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { requireAdmin, type AuthedRequest } from "../middleware/auth.js";
import { HttpError } from "../lib/errors.js";
import { diagnosticIngestGlobalRateLimiter, diagnosticIngestRateLimiter } from "../lib/rateLimit.js";
import { recordDiagnosticEvent } from "../services/diagnosticEvents.js";

const router = Router();

const MAX_LIMIT = 500;
const DEFAULT_LIMIT = 100;

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

type ProblemInput = Record<string, unknown>;
type ProblemData = { title?: string; description?: string | null; status?: string; severity?: string; category?: string; frontendUrl?: string | null; backendUrl?: string | null; errorMessage?: string | null; stepsToReproduce?: string | null; fixNotes?: string | null; testedBy?: string | null; testedAt?: string | null; };

function parseString(value: unknown, field: string, maxLength = 10_000): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new HttpError(400, "VALIDATION_ERROR", `${field} must be a string`);
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw new HttpError(400, "VALIDATION_ERROR", `${field} is too long`);
  }
  return normalized || null;
}

function parseRouteId(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid problem ID");
  }
  return value;
}

function parsePagination(value: unknown, fallback: number, maximum: number): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid pagination parameter");
  }
  return Math.min(parsed, maximum);
}

function serializeProblem(problem: Awaited<ReturnType<typeof prisma.diagnosticProblem.findUniqueOrThrow>>) {
  return {
    id: problem.id,
    title: problem.title,
    description: problem.description,
    status: problem.status,
    severity: problem.severity,
    category: problem.category,
    frontend_url: problem.frontendUrl,
    backend_url: problem.backendUrl,
    error_message: problem.errorMessage,
    steps_to_reproduce: problem.stepsToReproduce,
    fix_notes: problem.fixNotes,
    tested_by: problem.testedBy,
    tested_at: problem.testedAt,
    created_at: problem.createdAt.toISOString(),
    updated_at: problem.updatedAt.toISOString(),
  };
}

function parseProblemInput(body: ProblemInput, partial = false): ProblemData {
  const allowed = new Set([
    "title", "description", "status", "severity", "category",
    "frontend_url", "backend_url", "error_message", "steps_to_reproduce",
    "fix_notes", "tested_by", "tested_at",
  ]);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) throw new HttpError(400, "VALIDATION_ERROR", `Unknown field: ${key}`);
  }

  const data: ProblemData = {};
  const fields: Array<[string, keyof ProblemData, number]> = [
    ["description", "description", 10_000],
    ["status", "status", 80],
    ["severity", "severity", 80],
    ["category", "category", 120],
    ["frontend_url", "frontendUrl", 2_048],
    ["backend_url", "backendUrl", 2_048],
    ["error_message", "errorMessage", 10_000],
    ["steps_to_reproduce", "stepsToReproduce", 10_000],
    ["fix_notes", "fixNotes", 10_000],
    ["tested_by", "testedBy", 200],
    ["tested_at", "testedAt", 100],
  ];

  if (!partial || Object.hasOwn(body, "title")) {
    const title = parseString(body.title, "title", 300);
    if (!title) throw new HttpError(400, "VALIDATION_ERROR", "Title is required");
    data.title = title;
  }

  for (const [inputKey, outputKey, maxLength] of fields) {
    if (Object.hasOwn(body, inputKey)) {
      const value = parseString(body[inputKey], inputKey, maxLength);
      if ((outputKey === "status" || outputKey === "severity" || outputKey === "category") && value === null) {
        throw new HttpError(400, "VALIDATION_ERROR", `${inputKey} cannot be empty`);
      }
      Object.assign(data, { [outputKey]: value });
    }
  }

  return data;
}

function isRecord(value: unknown): value is ProblemInput {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** GET /api/diagnostic/overview — live content statistics (admin only). */
router.get("/overview", requireAdmin, async (_req, res) => {
  const [totalUsers, totalProducts, totalModels, totalCategories, totalRequests] =
    await Promise.all([
      prisma.user.count({ where: { role: { not: "admin" } } }),
      prisma.product.count(),
      prisma.curtainModel.count(),
      prisma.curtainCategory.count({ where: { inCatalog: true } }),
      prisma.consultationRequest.count(),
    ]);

  res.set("Cache-Control", "private, no-store");
  res.json({
    totalUsers,
    totalProducts,
    totalModels,
    totalCategories,
    totalRequests,
  });
});

/** POST /api/diagnostic/events/ingest — bounded, redacted browser telemetry. */
router.post("/events/ingest", diagnosticIngestGlobalRateLimiter, diagnosticIngestRateLimiter, asyncRoute(async (req, res) => {
  if (!isRecord(req.body)) throw new HttpError(400, "VALIDATION_ERROR", "Request body must be an object");
  const allowed = new Set(["kind", "errorType", "message", "stack", "route", "method", "statusCode", "requestId"]);
  for (const key of Object.keys(req.body)) {
    if (!allowed.has(key)) throw new HttpError(400, "VALIDATION_ERROR", `Unknown field: ${key}`);
  }
  const stringField = (key: string, maxLength: number, required = false): string | null => {
    const value = req.body[key];
    if (value === undefined || value === null || value === "") {
      if (required) throw new HttpError(400, "VALIDATION_ERROR", `${key} is required`);
      return null;
    }
    if (typeof value !== "string" || value.length > maxLength) {
      throw new HttpError(400, "VALIDATION_ERROR", `${key} must be a string shorter than ${maxLength} characters`);
    }
    return value;
  };

  const statusValue = req.body.statusCode;
  if (statusValue !== undefined && statusValue !== null &&
      (typeof statusValue !== "number" || !Number.isInteger(statusValue) || statusValue < 0 || statusValue > 599)) {
    throw new HttpError(400, "VALIDATION_ERROR", "statusCode is invalid");
  }

  const event = await recordDiagnosticEvent({
    source: "frontend",
    kind: stringField("kind", 64) || "runtime_error",
    errorType: stringField("errorType", 160),
    message: stringField("message", 2_000, true)!,
    stack: stringField("stack", 12_000),
    route: stringField("route", 2_048),
    method: stringField("method", 10),
    statusCode: statusValue as number | null | undefined,
    requestId: stringField("requestId", 128),
    userAgent: req.get("user-agent") || null,
  });
  if (!event) throw new HttpError(400, "VALIDATION_ERROR", "A diagnostic message is required");
  res.set("Cache-Control", "no-store");
  res.status(202).json({ ok: true });
}));

/** GET /api/diagnostic/events — detailed runtime telemetry (admin only). */
router.get("/events", requireAdmin, asyncRoute(async (req: AuthedRequest, res) => {
  const query = req.query as Record<string, unknown>;
  const limit = parsePagination(query.limit, 100, 100);
  const offset = parsePagination(query.offset, 0, 1_000_000);
  const where: { source?: string } = {};
  if (typeof query.source === "string" && query.source.trim()) {
    if (!["frontend", "backend", "process"].includes(query.source)) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid diagnostic source");
    }
    where.source = query.source;
  }

  const [events, total] = await Promise.all([
    prisma.diagnosticEvent.findMany({
      where,
      orderBy: { lastSeenAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.diagnosticEvent.count({ where }),
  ]);
  res.set("Cache-Control", "private, no-store");
  res.json({
    events: events.map((event) => ({
      id: event.id,
      source: event.source,
      kind: event.kind,
      errorType: event.errorType,
      message: event.message,
      stack: event.stack,
      route: event.route,
      method: event.method,
      statusCode: event.statusCode,
      requestId: event.requestId,
      userAgent: event.userAgent,
      occurrences: event.occurrences,
      firstSeenAt: event.firstSeenAt.toISOString(),
      lastSeenAt: event.lastSeenAt.toISOString(),
    })),
    total,
    limit,
    offset,
  });
}));

/** GET /api/diagnostic/problems — list problems (admin only). */
router.get("/problems", requireAdmin, async (req: AuthedRequest, res) => {
  const query = req.query as Record<string, unknown>;
  const limit = parsePagination(query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const offset = parsePagination(query.offset, 0, 1_000_000);
  const where: { status?: string; severity?: string; category?: string } = {};

  for (const key of ["status", "severity", "category"] as const) {
    const value = query[key];
    if (typeof value === "string" && value.trim()) where[key] = value.trim();
  }

  const [problems, total] = await Promise.all([
    prisma.diagnosticProblem.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.diagnosticProblem.count({ where }),
  ]);

  res.json({
    problems: problems.map(serializeProblem),
    total,
    limit,
    offset,
  });
});

/** POST /api/diagnostic/problems — create a problem (admin only). */
router.post("/problems", requireAdmin, async (req: AuthedRequest, res) => {
  if (!isRecord(req.body)) throw new HttpError(400, "VALIDATION_ERROR", "Request body must be an object");
  const data = parseProblemInput(req.body);
  const problem = await prisma.diagnosticProblem.create({
    data: {
      id: `prob-${randomUUID()}`,
      title: data.title!,
      description: data.description,
      status: data.status || "open",
      severity: data.severity || "medium",
      category: data.category || "general",
      frontendUrl: data.frontendUrl,
      backendUrl: data.backendUrl,
      errorMessage: data.errorMessage,
      stepsToReproduce: data.stepsToReproduce,
      fixNotes: data.fixNotes,
      testedBy: data.testedBy,
      testedAt: data.testedAt,
    },
  });
  res.status(201).json(serializeProblem(problem));
});

/** GET /api/diagnostic/problems/:id — get one problem (admin only). */
router.get("/problems/:id", requireAdmin, async (req: AuthedRequest, res) => {
  const id = parseRouteId(req.params.id);
  const problem = await prisma.diagnosticProblem.findUnique({ where: { id } });
  if (!problem) throw new HttpError(404, "NOT_FOUND", "Problem not found");
  res.json(serializeProblem(problem));
});

/** PATCH /api/diagnostic/problems/:id — update a problem (admin only). */
router.patch("/problems/:id", requireAdmin, async (req: AuthedRequest, res) => {
  const id = parseRouteId(req.params.id);
  if (!isRecord(req.body)) throw new HttpError(400, "VALIDATION_ERROR", "Request body must be an object");
  const data = parseProblemInput(req.body, true);
  if (Object.keys(data).length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "At least one field is required");
  }

  const problem = await prisma.diagnosticProblem.updateMany({
    where: { id },
    data,
  });
  if (problem.count === 0) throw new HttpError(404, "NOT_FOUND", "Problem not found");
  const updated = await prisma.diagnosticProblem.findUniqueOrThrow({ where: { id } });
  res.json(serializeProblem(updated));
});

/** DELETE /api/diagnostic/problems/:id — delete a problem (admin only). */
router.delete("/problems/:id", requireAdmin, async (req: AuthedRequest, res) => {
  const id = parseRouteId(req.params.id);
  const deleted = await prisma.diagnosticProblem.deleteMany({ where: { id } });
  if (deleted.count === 0) throw new HttpError(404, "NOT_FOUND", "Problem not found");
  res.json({ ok: true, id });
});

/** GET /api/diagnostic/health — system health check (admin only). */
router.get("/health", requireAdmin, async (_req, res) => {
  const checks: Record<string, { status: string; message?: string; latency_ms?: number }> = {};

  const backendStart = Date.now();
  checks.backend = {
    status: "ok",
    message: "Backend is running",
    latency_ms: Date.now() - backendStart,
  };

  const databaseStart = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = {
      status: "ok",
      message: "Database is connected",
      latency_ms: Date.now() - databaseStart,
    };
  } catch {
    checks.database = {
      status: "error",
      message: "Database connection failed",
      latency_ms: Date.now() - databaseStart,
    };
  }

  const count = await prisma.diagnosticProblem.count();
  checks.problems = {
    status: "ok",
    message: `${count} problems tracked`,
    latency_ms: 0,
  };

  const allOk = Object.values(checks).every((check) => check.status === "ok");
  res.json({
    status: allOk ? "healthy" : "degraded",
    timestamp: new Date().toISOString(),
    checks,
  });
});

/** GET /api/diagnostic/stats — problem statistics (admin only). */
router.get("/stats", requireAdmin, async (_req, res) => {
  const [byStatus, bySeverity, byCategory, total] = await Promise.all([
    prisma.diagnosticProblem.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.diagnosticProblem.groupBy({ by: ["severity"], _count: { _all: true } }),
    prisma.diagnosticProblem.groupBy({ by: ["category"], _count: { _all: true } }),
    prisma.diagnosticProblem.count(),
  ]);

  res.json({
    total,
    byStatus: byStatus.map((row) => ({ status: row.status, count: row._count._all })),
    bySeverity: bySeverity.map((row) => ({ severity: row.severity, count: row._count._all })),
    byCategory: byCategory.map((row) => ({ category: row.category, count: row._count._all })),
  });
});

export default router;
