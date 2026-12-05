# AI Workspace Provider Setup

The AI workspace is a backend-only, opt-in feature. Provider credentials belong in `backend/.env` or a secret manager. Every provider and optional modality is disabled by default.

## Safety model

A provider is eligible only when its server-side credential, explicit `AI_ENABLE_*` flag, and static model allowlist permit it. Application quotas and circuit breakers reduce accidental use but are not provider billing caps. A gateway's free tier does not make every upstream model free.

Never put AI credentials in `NEXT_PUBLIC_*` variables, commit them, or send them to the frontend.

## Routing

Automatic chat routing considers enabled, allowlisted routes in the order defined in `backend/src/services/aiRouting.ts` and `backend/src/services/aiProviders.ts`. The application never widens the allowlist based only on a user-supplied model name. A pinned provider/model request stays pinned and does not silently fall back to a paid or unlisted model.

The currently supported provider families are:

- Cloudflare Workers AI
- NVIDIA NIM
- Google Gemini
- Groq
- OpenRouter `:free` variants
- Vercel AI Gateway's explicitly allowlisted free model

The exact model IDs and capabilities are code-owned. Review the provider registry before documenting or enabling a new model because availability, quotas, prices, and regional access change over time.

## Enable a provider

```bash
cd backend
cp .env.example .env
```

Set only the required server-side credential and the corresponding flag, then restart the backend. Examples:

```dotenv
AI_ENABLE_CLOUDFLARE=true
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...

AI_ENABLE_NVIDIA=true
NVIDIA_API_KEY=...

AI_ENABLE_GOOGLE=true
GOOGLE_GENERATIVE_AI_API_KEY=...

AI_ENABLE_GROQ=true
GROQ_API_KEY=...

AI_ENABLE_OPENROUTER=true
OPENROUTER_API_KEY=...

AI_ENABLE_VERCEL_AI_GATEWAY=true
VERCEL_AI_GATEWAY_API_KEY=...
```

Do not enable multiple providers merely to obtain silent fallback. Enable an intentional fallback set only after reviewing each provider's terms, limits, and account billing.

## Cloudflare-specific features

Cloudflare AI Search and Cloudflare Web Search have separate configuration and quotas. Web Search is off by default and requires a BYOK alias to avoid accidental gateway credit usage. Optional embeddings, reranking, and transcription are also disabled by default.

Durable image jobs require `AI_IMAGE_QUEUE_ENABLED=true`, a deployed Worker Queue consumer, and a valid `AI_QUEUE_WORKER_URL`. Do not enable the flag before the queue binding and consumer are deployed.

## Application guards

The following environment variables are application-level limits, not provider billing guarantees:

- `AI_MAX_OUTPUT_TOKENS`
- `AI_DAILY_CHAT_REQUESTS`
- `AI_DAILY_IMAGE_COUNT`
- `AI_DAILY_EMBEDDING_REQUESTS`
- `AI_DAILY_RERANK_REQUESTS`
- `AI_DAILY_TRANSCRIPTION_REQUESTS`
- `AI_DAILY_TOTAL_TOKENS`
- `AI_CLOUDFLARE_DAILY_QUOTA_UNITS`

When all routes are unavailable, exhausted, or disabled, the backend should fail closed with an error rather than selecting an unlisted model.

## Verify configuration

Restart the backend and inspect:

```bash
curl --fail http://localhost:3001/api/ai/providers
```

The response shows which routes are configured and available. A route marked unavailable usually lacks its credential, enable flag, supported model, or required account configuration.

## Troubleshooting

- **Not configured:** verify the exact API key variable and matching `AI_ENABLE_*` flag.
- **HTTP 429:** the provider or model quota was reached; wait for reset or use another explicitly enabled route.
- **No eligible route:** confirm that the requested model is in the code allowlist and that all required flags are enabled.
- **Unexpected billing risk:** disable the provider immediately, review gateway/provider settings, and confirm there is no paid fallback or automatic credit purchase configured outside this repository.
