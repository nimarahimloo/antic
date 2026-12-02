import test from "node:test";
import assert from "node:assert/strict";
import { getAIModelInfo, listAIProviders } from "../src/services/aiProviders.ts";

const names = [
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_API_TOKEN",
  "AI_ENABLE_CLOUDFLARE",
  "NVIDIA_API_KEY",
  "AI_ENABLE_NVIDIA",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "AI_ENABLE_GOOGLE",
  "OPENROUTER_API_KEY",
  "AI_ENABLE_OPENROUTER",
  "GROQ_API_KEY",
  "AI_ENABLE_GROQ",
  "VERCEL_AI_GATEWAY_API_KEY",
  "AI_ENABLE_VERCEL_AI_GATEWAY",
];

function withEnvironment(values: Record<string, string>, callback: () => void) {
  const previous = new Map(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) {
      delete process.env[name];
      if (Object.hasOwn(values, name)) process.env[name] = values[name];
    }
    callback();
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

test("credentials do not activate providers without an explicit enable flag", () => {
  withEnvironment(
    {
      CLOUDFLARE_ACCOUNT_ID: "account",
      CLOUDFLARE_API_TOKEN: "set",
      NVIDIA_API_KEY: "set",
      GOOGLE_GENERATIVE_AI_API_KEY: "set",
      OPENROUTER_API_KEY: "set",
    },
    () => {
      const providers = listAIProviders();
      assert.equal(providers.length, 6);
      assert.ok(providers.every((provider) => provider.configured === false));
    },
  );
});

test("Groq and Vercel expose only the verified free chat model allowlists", () => {
  withEnvironment(
    {
      GROQ_API_KEY: "set",
      AI_ENABLE_GROQ: "true",
      VERCEL_AI_GATEWAY_API_KEY: "set",
      AI_ENABLE_VERCEL_AI_GATEWAY: "true",
    },
    () => {
      const providers = listAIProviders();
      const groq = providers.find((provider) => provider.id === "groq");
      const vercel = providers.find((provider) => provider.id === "vercel");
      assert.ok(groq?.configured);
      assert.ok(vercel?.configured);
      assert.equal(groq.kind, "inference");
      assert.equal(vercel.kind, "gateway");
      assert.deepEqual(groq.models.map((model) => model.id), ["openai/gpt-oss-120b"]);
      assert.deepEqual(vercel.models.map((model) => model.id), ["nvidia/nemotron-3.5-lightning-free"]);
      assert.equal(groq.models[0]?.freeTier, "quota-limited");
      assert.equal(vercel.models[0]?.freeTier, "zero-rated");
      assert.throws(() => getAIModelInfo("groq", "openai/gpt-oss-20b"));
      assert.throws(() => getAIModelInfo("vercel", "openai/gpt-oss-120b"));
    },
  );
});

test("a provider activates only when its own explicit enable flag is true", () => {
  withEnvironment(
    {
      CLOUDFLARE_ACCOUNT_ID: "account",
      CLOUDFLARE_API_TOKEN: "set",
      AI_ENABLE_CLOUDFLARE: "true",
      NVIDIA_API_KEY: "set",
      AI_ENABLE_NVIDIA: "true",
      GOOGLE_GENERATIVE_AI_API_KEY: "set",
      AI_ENABLE_GOOGLE: "true",
      OPENROUTER_API_KEY: "set",
      AI_ENABLE_OPENROUTER: "true",
      GROQ_API_KEY: "set",
      AI_ENABLE_GROQ: "true",
      VERCEL_AI_GATEWAY_API_KEY: "set",
      AI_ENABLE_VERCEL_AI_GATEWAY: "true",
    },
    () => {
      const providers = listAIProviders();
      assert.ok(providers.every((provider) => provider.configured === true));
    },
  );
});
