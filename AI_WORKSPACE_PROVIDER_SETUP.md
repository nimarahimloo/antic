# AI Workspace Provider Setup Guide

This guide documents the server-side, opt-in chat routes in Antic. Provider credentials stay in `backend/.env` or a secret manager. Every provider starts disabled. The backend accepts only the static model allowlists in `backend/src/services/aiProviders.ts`; do not treat a model name, SDK, or free gateway as proof that inference is free.

## Routing and cost behavior

Automatic mode tries configured routes in this order: Cloudflare Workers AI, NVIDIA NIM, Google Gemini, Groq, OpenRouter, and Vercel AI Gateway. It can fail over only to another configured provider/model in those allowlists. A manually pinned provider/model has no application-level failover. If no eligible route is available, the API returns an error instead of selecting an unlisted paid model.

An inference provider runs the model and has its own quota and billing. A gateway routes or manages requests; its free features do not make every upstream model free. OpenRouter is limited here to `:free` variants. Vercel is limited to one model listed at a zero token price. Keep provider-side model fallbacks and paid model chains out of the Vercel team configuration. Do not add credentials or enable a provider until its current terms and account eligibility have been reviewed.

## Current chat allowlists

The current static allowlist is intentionally small. Cloudflare Workers AI exposes GLM-4.7 Flash and GPT-OSS 20B/120B. Its Free allocation is 10,000 Neurons per day, but eligibility is model-specific; Workers Paid can charge above the allocation. The Cloudflare Gateway linked to this project reports `workers_ai_billing_mode=postpaid`. Keep Cloudflare inference disabled until the account plan and overage exposure have been reviewed. `AI_CLOUDFLARE_DAILY_QUOTA_UNITS=9000` is an approximate application guard, not a provider billing cap. See [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [model limits](https://developers.cloudflare.com/workers-ai/platform/limits/).

Google Gemini exposes `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, and `gemini-3.5-flash-lite`, which Google currently lists with free input/output token pricing. Free quotas vary by project and model, and Google does not publish a guaranteed universal quota for most models. Free-tier data may be used to improve Google products; do not send sensitive information. Check the active project limits and supported region in AI Studio before use. See [Gemini pricing](https://aistudio.google.com/docs/pricing), [rate limits](https://aistudio.google.com/docs/rate-limits.md), and [terms](https://aistudio.google.com/docs/terms).

NVIDIA NIM is a direct inference provider. The model IDs in the registry were verified against its free endpoint catalogue on 2026-11-23. Availability, request limits, and free eligibility may change by account; check the [live NVIDIA model list](https://build.nvidia.com/models) and account dashboard before enabling it.

Groq is a direct inference provider. Antic exposes only `openai/gpt-oss-120b`, whose model page documents tool use and whose Free Plan table lists 30 requests/minute, 1,000 requests/day, 8,000 tokens/minute, and 200,000 tokens/day at the organization level. The Free Plan returns HTTP 429 when a limit is exceeded. The model page also lists token prices for the Developer Plan; those rates must not be interpreted as Free Plan terms or as permission to upgrade. See [Groq model capabilities](https://console.groq.com/docs/model/openai/gpt-oss-120b) and [current rate limits](https://console.groq.com/docs/rate-limits).

OpenRouter is a model gateway. The allowlist currently contains `google/gemma-4-26b-a4b-it:free`, `liquid/lfm-3-1.7b:free`, and `baidu/ernie-5.5-flash-preview:free`. The live model API reported zero input/output prices and tool support for these IDs on 2026-12-02. Free request limits depend on account history: the documented basic allowance is 50 free requests/day, and a higher allowance can depend on prior purchased credits. Do not buy credits to raise a quota for this application. OpenRouter's model catalogue and provider availability can change. See [free variants](https://openrouter.ai/docs/guides/routing/model-variants/free), [free router](https://openrouter.ai/docs/guides/routing/routers/free-router), and [rate limits](https://openrouter.ai/docs/api_reference/limits).

Vercel AI Gateway is a gateway, not a separate model-inference provider. Antic exposes only `nvidia/nemotron-3.5-lightning-free`, which the current Vercel catalogue lists as Free and with tool use. Gateway's Free tier has a limited model catalogue and lower per-model rate limits. Vercel documents $5/month in free AI Gateway credits and requires a valid payment method for free-credit access. Buying credits moves the team to the paid tier; BYOK, add-ons, fallback settings, or other model selections can create charges. The Antic allowlist does not add a paid model chain, but review the Vercel team billing and fallback settings before enabling this route. See [Vercel model catalogue](https://vercel.com/ai-gateway/models?freeTier=true), [pricing](https://vercel.com/docs/ai-gateway/pricing), and [getting started](https://vercel.com/docs/ai-gateway/getting-started).

These provider facts are time-sensitive and do not promise access from every account or region. Confirm current model pricing, account eligibility, quota, and upstream terms before production use.

## Enable a provider

Copy `backend/.env.example` to `backend/.env`. Add only the chosen server-side API key and set that provider's own `AI_ENABLE_*` flag to `true`. Keep all other providers disabled unless they are intentionally part of automatic failover.

For Cloudflare Workers AI, set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `AI_ENABLE_CLOUDFLARE=true` only after reviewing the postpaid account configuration. Use a token with the minimum Workers AI permissions required by the [official REST API guide](https://developers.cloudflare.com/workers-ai/get-started/rest-api/).

For NVIDIA NIM, set `NVIDIA_API_KEY` and `AI_ENABLE_NVIDIA=true`. For Gemini, set `GOOGLE_GENERATIVE_AI_API_KEY` and `AI_ENABLE_GOOGLE=true`. For OpenRouter, set `OPENROUTER_API_KEY` and `AI_ENABLE_OPENROUTER=true`.

For Groq Free Plan, set `GROQ_API_KEY` and `AI_ENABLE_GROQ=true`. For Vercel AI Gateway, set `VERCEL_AI_GATEWAY_API_KEY` and `AI_ENABLE_VERCEL_AI_GATEWAY=true`. The Vercel key is team-scoped; the Gateway can be called from this backend without deploying Antic to Vercel. Keep the key private and do not enable paid model fallbacks or automatic credit top-up.

Restart the backend after changing environment variables. Check `GET /api/ai/providers` to confirm which routes are enabled and which models are available. The workspace's own request/token quotas are additional application guards; they do not replace the provider's quota or billing controls.

## Safety checks

- All credentials and inference remain backend-only; never put API keys in a `NEXT_PUBLIC_*` variable.
- Each `AI_ENABLE_*` flag defaults to `false`. Supplying a key alone does not enable a route.
- Auto mode may switch between enabled allowlisted models. It never widens the allowlist. A pinned model stays on that model and does not use application-level failover.
- Cloudflare's local Neuron guard is an estimate, not a contractual spending limit. The linked Gateway's postpaid status must be reviewed separately.
- A gateway may add account-level credits, BYOK, provider fallback, storage, or optional-feature billing. Keep these settings off or verify their exact terms before use.
- Do not add a model because its name contains `free`, `free-tier`, or `:free` without checking its current official model record and access terms.

## Troubleshooting

A provider marked “not configured” is missing its API key or explicit enable flag. An HTTP 429 usually indicates a provider quota or rate limit; wait for the provider's reset or use another explicitly enabled route. If all routes are disabled, unavailable, or exhausted, the workspace should fail closed rather than use an unlisted model. A pinned-model request will not fall back to another provider.
