import { HttpError } from "../lib/errors.js";

const DEFAULT_QUEUE_WORKER_URL = "https://mcp.pardehantic.ir/internal/ai-jobs";

export function isAIImageQueueEnabled() {
  return process.env.AI_IMAGE_QUEUE_ENABLED?.trim().toLowerCase() === "true";
}

/** Publish only the durable database job ID; private prompts and file IDs stay in PostgreSQL. */
export async function enqueueAIImageJob(jobId: string) {
  const token = process.env.MCP_WORKER_TOKEN?.trim();
  if (!token) {
    throw new HttpError(503, "MCP_WORKER_TOKEN برای اتصال امن به Cloudflare Queue تنظیم نشده است.");
  }
  let endpoint = process.env.AI_QUEUE_WORKER_URL?.trim() || DEFAULT_QUEUE_WORKER_URL;
  while (endpoint.endsWith("/")) endpoint = endpoint.slice(0, -1);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ jobId }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new HttpError(503, "ارتباط با Cloudflare Queue برقرار نشد؛ درخواست در صف محلی باقی ماند.");
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { error?: unknown } | null;
    throw new HttpError(503, typeof detail?.error === "string" ? detail.error : `Cloudflare Queue returned HTTP ${response.status}.`);
  }
  return await response.json().catch(() => ({ accepted: true, jobId }));
}
