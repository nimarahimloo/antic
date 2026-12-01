# Cloudflare Workers AI integration

This backend uses the official Cloudflare Agents AI SDK provider for Workers AI language models from the Bun/Node.js runtime:

- Package: `agents/models/ai-sdk`
- Runtime: Bun (Node.js >= 22 compatible)
- AI SDK: v7
- Gateway: `CLOUDFLARE_AI_GATEWAY_ID` (defaults to the existing `nvidia-m` gateway)
- Gateway logging is disabled in the SDK configuration (`collectLog: false`); response caching is not enabled here.

## Required credentials and permissions

Set these only in the backend runtime's secret environment, never in browser code:

```dotenv
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_AI_GATEWAY_ID=nvidia-m
AI_ENABLE_CLOUDFLARE=false
```

The API token needs Workers AI Read for the Workers AI `@cf/*` string model IDs used here. AI Gateway Run is needed when passing vendor model objects; this integration does not do that. The implementation does not create gateways, alter gateway billing, add provider keys, or change account settings.

Cloudflare chat models are allowlisted in `backend/src/services/aiProviders.ts`. Do not add a model by guessing its id or price. Keep chat failover in the application's existing `aiRouting` layer so manual model selection remains pinned and automatic mode can preserve its provider priority.

## Implemented modalities

| Capability | Model | Endpoint / behavior |
| --- | --- | --- |
| Chat, streaming, tool calling | GLM 4.7 Flash and existing GPT-OSS allowlist | Existing `POST /api/ai/chat`, official Agents SDK adapter |
| Image generation/editing | Existing FLUX.2 allowlist | Existing multipart Workers AI route; reference images remain supported |
| Embeddings | `@cf/qwen/qwen3-embedding-0.6b` | `POST /api/ai/workers/embeddings` |
| Reranking | `@cf/baai/bge-reranker-base` | `POST /api/ai/workers/rerank`; optional second stage for AI Search |
| Persian transcription | `@cf/openai/whisper-large-v3-turbo` | `POST /api/ai/workers/transcribe`, accepts multipart audio and returns text |

There is deliberately no Persian text-to-speech route. The reviewed catalog did not provide a current, documented Persian voice suitable for this application; English/Spanish voices and deprecated MeloTTS are not substituted.

## Feature flags and safety

All new non-chat modalities are opt-in and default to off:

```dotenv
AI_ENABLE_WORKERS_AI_EMBEDDINGS=false
AI_ENABLE_WORKERS_AI_RERANKING=false
AI_ENABLE_WORKERS_AI_TRANSCRIPTION=false
AI_TRANSCRIPTION_MAX_DURATION_SECONDS=600
AI_SEARCH_DAILY_QUERY_LIMIT=20
AI_DAILY_EMBEDDING_REQUESTS=30
AI_DAILY_RERANK_REQUESTS=20
AI_DAILY_TRANSCRIPTION_REQUESTS=5
AI_CLOUDFLARE_DAILY_QUOTA_UNITS=9000
```

Each modality additionally requires `AI_ENABLE_CLOUDFLARE=true` and the Cloudflare credentials. Local usage is enforced per user and UTC day; Cloudflare's account-level free allowance remains authoritative and may be shared by other clients. The application quota is a protective local limit, not a guarantee of zero billing.

Audio uploads are processed in memory, are not persisted as AI workspace files, accept an explicit MIME allowlist, are capped at 12 MiB, and are checked for duration before inference. The default duration limit is 10 minutes.

## API

- `GET /api/ai/workers/capabilities` — safe capability/configuration summary; never returns credentials.
- `POST /api/ai/workers/embeddings` — JSON `{ "texts": ["..."] }`, at most 20 strings.
- `POST /api/ai/workers/rerank` — JSON `{ "query": "...", "documents": ["..."], "topN": 4 }`.
- `POST /api/ai/workers/transcribe` — multipart `file` plus optional `language=fa|en`.

All routes inherit the AI workspace admin authentication middleware. Embedding and reranking results are returned to the authenticated admin caller; audio is not retained.

## AI Search

The existing Cloudflare AI Search REST integration remains retrieval-only. Optional Workers AI reranking reorders only retrieved chunks that have passed the existing domain and relevance checks. Reranking is disabled unless `AI_ENABLE_WORKERS_AI_RERANKING=true`, is separately quota-accounted, and fails open to the original retrieval order. The catalog entry `@cf/baai/bge-reranker-base` is not documented as Persian-specialized; validate it on a representative Persian evaluation set before enabling it in production.

AI Search itself has a separate Cloudflare product quota. The process-local `AI_SEARCH_DAILY_QUERY_LIMIT` does not impose an account-wide limit on other clients or on MCP.

## Operational verification

After dependencies are installed, run from `backend`:

```bash
bun run build
bun tests/ai-routing.test.ts
bun run test:ai-provider-gating
```

A successful TypeScript build and tests must be confirmed in CI or on a clean checkout before merging. This branch does not merge or deploy itself.


## Cloudflare Web Search API

The admin AI workspace has an optional `web_search` tool for live public-web search. This is separate from the existing AI Search RAG integration, which retrieves indexed content from `pardehantic.ir`.

The feature is disabled by default. Configure `CLOUDFLARE_ACCOUNT_ID`, a dedicated `CLOUDFLARE_WEB_SEARCH_API_TOKEN` with Account > Workers AI: Read and Account > AI Gateway: Read, `CLOUDFLARE_WEB_SEARCH_GATEWAY_ID`, `CLOUDFLARE_WEB_SEARCH_PROVIDER` (`ceramic`, `exa`, or `linkup`), and `CLOUDFLARE_WEB_SEARCH_BYOK_ALIAS` matching a provider key alias stored on that gateway. Then explicitly set `AI_ENABLE_WEB_SEARCH=true`.

A BYOK alias is mandatory: omitting it can silently bill AI Gateway credits when no default provider key exists. With an explicit alias, a missing key fails closed. The selected search provider bills its own account according to its pricing; verify its pricing and account limits before enabling.

The model can submit only a query and capped result count (maximum 10). Provider, gateway, BYOK alias, timeout, daily request limit, and maximum result count (`AI_WEB_SEARCH_MAX_RESULTS`, default 5) are server-controlled. Search results are treated as untrusted input and only HTTPS result URLs are returned. This tool returns search results but does not automatically fetch the linked pages.

The integration calls Cloudflare's documented Web Search REST endpoint from the existing Bun/Express backend. It does not add a Worker binding and does not replace the current AI Search RAG pipeline.
