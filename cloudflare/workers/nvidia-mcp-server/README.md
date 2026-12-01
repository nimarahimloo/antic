# NVIDIA MCP Worker

The public Worker at `mcp.pardehantic.ir/mcp` is a read-only MCP transport for the catalog and public project tools. It does not run inference or serve private AI files.

## Bindings

| Name | Type | Required | Purpose |
| --- | --- | --- | --- |
| `MCP_PUBLIC_API_URL` | Text | No | Public read-only entity API base. Defaults to `https://pardehantic.ir/api/entities`. The Worker only exposes allowlisted projections from `CurtainCategory`, `CurtainModel`, and `Project`. |
| `MCP_BACKEND_URL` | Text | No | Backend tools endpoint. Defaults to `https://pardehantic.ir/api/mcp/tools`. |
| `MCP_CATALOG_CACHE` | KV namespace | No | Optional read-through cache for public catalog lists. Bind to the existing `pardehantic-ai-assets` namespace. |
| `AI_JOBS` | Queue producer binding | Required for async image jobs | Publishes durable AI image job IDs to the existing `pardehantic-ai-jobs` queue. |
| `MCP_WORKER_TOKEN` | Secret text | Required for async image jobs | Shared secret used to authenticate Backend enqueue requests and Worker-to-Backend job callbacks. The Backend `MCP_WORKER_TOKEN` must match exactly. |
| `AI_QUEUE_BACKEND_URL` | Text | No | Backend internal job callback URL. Defaults to `https://pardehantic.ir/api/ai/internal/jobs/process`. |

The Worker calls the Backend public-read entity API directly. `CurtainCategory`, `CurtainModel`, and `Project` are declared public-read by the Backend. The Worker applies explicit field projections and never forwards complete entity rows, authentication data, admin endpoints, or private AI data. The public MCP catalog calls do not use `MCP_WORKER_TOKEN`; the secret is used only by the authenticated private queue producer and Backend callback.

## KV cache policy

Only `list_categories` and `list_projects` are cached. Successful responses are stored for 60 seconds and KV reads use a 30-second edge cache TTL. The scheduled Workflow runs every 15 minutes; by then the previous cache entry has expired, so each run repopulates it from the Backend. Search and model-detail requests always reach the Backend. A KV read or write failure is fail-open and must not break a successful Backend response. The Backend public entity API remains the source of truth.

KV is eventually consistent, so it must not be used for authorization, payment state, inventory, or other correctness-critical records.

## R2

R2 is intentionally not bound to this Worker. The MCP service has no binary upload/download use case. Activate R2 and bind a bucket only when a separate application component has a defined object-storage requirement, authorization model, lifecycle policy, and cost review. Keep private AI file access in the Backend's private storage flow rather than exposing it through this public MCP Worker.


## AI image queue

The existing `pardehantic-ai-jobs` Queue is used for durable image-generation jobs. The Backend stores prompts, user ownership, private reference-file IDs, and idempotency state in PostgreSQL; only the opaque `jobId` is published to the Queue. The Worker authenticates the Backend producer at `POST /internal/ai-jobs`, sends the job to `AI_JOBS`, and consumes batches with bounded retries and a dead-letter queue named `pardehantic-ai-jobs-dlq`. Each message is processed by the Backend's authenticated internal endpoint, which runs the existing provider routing and private-file pipeline. Do not expose this endpoint publicly without the shared bearer token.

Deploy the Worker with the `AI_JOBS` queue binding and configure its Queue consumer with a small batch size (1), 5 retries, and the dead-letter queue above. Set `AI_IMAGE_QUEUE_ENABLED=true` and `AI_QUEUE_WORKER_URL=https://mcp.pardehantic.ir/internal/ai-jobs` in the Backend environment only after the Worker consumer and the matching `MCP_WORKER_TOKEN` secret are verified. The frontend polls the authenticated job-status endpoint and keeps the existing image-generation result contract.
