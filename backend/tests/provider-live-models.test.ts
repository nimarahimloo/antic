import { describe, expect, test } from "bun:test";
import {
  decryptSecret,
  encryptSecret,
  maskKeyHint,
} from "../src/services/providerCredentials.ts";
import {
  parseCloudflareModels,
  parseGoogleModels,
  parseOpenRouterModels,
  parseVercelModels,
} from "../src/services/providerLiveModels.ts";

describe("provider credential encryption", () => {
  test("round-trips a key and never stores it in plain text", () => {
    const encrypted = encryptSecret("sk-test-secret-1234");
    expect(encrypted).not.toContain("sk-test-secret-1234");
    expect(decryptSecret(encrypted)).toBe("sk-test-secret-1234");
  });

  test("rejects tampered payloads", () => {
    const encrypted = encryptSecret("sk-test-secret-1234");
    const parts = encrypted.split(":");
    const data = parts[3];
    parts[3] = (data[0] === "A" ? "B" : "A") + data.slice(1);
    expect(decryptSecret(parts.join(":"))).toBeNull();
    expect(decryptSecret("not-a-payload")).toBeNull();
  });

  test("masks all but the last four characters", () => {
    expect(maskKeyHint("sk-abcd1234")).toBe("••••1234");
    expect(maskKeyHint("abc")).toBe("••••");
  });
});

describe("live model parsers", () => {
  test("google: strips models/ prefix, keeps token limits, marks allowlisted free", () => {
    const models = parseGoogleModels(
      {
        models: [
          {
            name: "models/gemini-3.8-flash",
            displayName: "Gemini 3.8 Flash",
            inputTokenLimit: 1048576,
            outputTokenLimit: 65536,
            supportedGenerationMethods: ["generateContent", "streamGenerateContent"],
          },
          {
            name: "models/gemini-embedding-001",
            displayName: "Embedding",
            inputTokenLimit: 8192,
            outputTokenLimit: 0,
            supportedGenerationMethods: ["embedContent"],
          },
        ],
      },
      new Set(["gemini-3.8-flash"]),
    );
    expect(models).toHaveLength(1);
    expect(models[0].id).toBe("gemini-3.8-flash");
    expect(models[0].contextWindow).toBe(1048576);
    expect(models[0].free).toBe(true);
  });

  test("openrouter: zero pricing and :free suffix are free; paid pricing is kept", () => {
    const models = parseOpenRouterModels({
      data: [
        {
          id: "some/model:free",
          name: "Some Free",
          context_length: 32768,
          pricing: { prompt: "0", completion: "0" },
          top_provider: { max_completion_tokens: 8192 },
          supported_parameters: ["tools"],
        },
        {
          id: "paid/model",
          name: "Paid",
          context_length: 128000,
          pricing: { prompt: "0.000003", completion: "0.000015" },
        },
      ],
    });
    expect(models[0].free).toBe(true);
    expect(models[0].supportsTools).toBe(true);
    expect(models[1].free).toBe(false);
    expect(models[1].pricing).toContain("0.000003");
  });

  test("vercel: zero pricing is free, others keep price text", () => {
    const models = parseVercelModels({
      data: [
        { id: "free/model", pricing: { input: "0", output: "0" } },
        { id: "paid/model", pricing: { input: "0.5", output: "1.5" } },
      ],
    });
    expect(models[0].free).toBe(true);
    expect(models[1].free).toBe(false);
    expect(models[1].pricing).toContain("0.5");
  });

  test("cloudflare: only Text Generation tasks, allowlisted marked free", () => {
    const models = parseCloudflareModels(
      {
        success: true,
        result: [
          {
            name: "@cf/zai-org/glm-4.7-flash",
            description: "GLM 4.7 Flash",
            task: { name: "Text Generation" },
            properties: [{ property_id: "context_window", value: 131072 }],
          },
          {
            name: "@cf/some/whisper",
            task: { name: "Automatic Speech Recognition" },
            properties: [],
          },
        ],
      },
      new Set(["@cf/zai-org/glm-4.7-flash"]),
    );
    expect(models).toHaveLength(1);
    expect(models[0].id).toBe("@cf/zai-org/glm-4.7-flash");
    expect(models[0].contextWindow).toBe(131072);
    expect(models[0].free).toBe(true);
  });
});
