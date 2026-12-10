import { API_BASE } from "./constants";
import { getToken } from "./token";
import { request } from "./core";
import type {
  AIWorkspaceConversation,
  AIWorkspaceFile,
  AIWorkspaceProvider,
  AIProviderLiveModels,
  AIProviderId,
  AIWorkspaceUsage,
  AIWorkspaceMemory,
  AIMemoryTypeInfo,
} from "@/types/ai-workspace";

export const aiApi = {
  async providers(): Promise<{ providers: AIWorkspaceProvider[] }> {
    return request("/ai/providers") as Promise<{ providers: AIWorkspaceProvider[] }>;
  },
  async saveProviderCredential(
    providerId: AIProviderId,
    body: { apiKey: string; accountId?: string; enabled?: boolean },
  ): Promise<{ provider: AIWorkspaceProvider; keyHint: string }> {
    return request(`/ai/providers/${encodeURIComponent(providerId)}/credential`, {
      method: "PUT",
      body,
    }) as Promise<{ provider: AIWorkspaceProvider; keyHint: string }>;
  },
  async setProviderEnabled(
    providerId: AIProviderId,
    enabled: boolean,
  ): Promise<{ provider: AIWorkspaceProvider }> {
    return request(`/ai/providers/${encodeURIComponent(providerId)}/credential`, {
      method: "PATCH",
      body: { enabled },
    }) as Promise<{ provider: AIWorkspaceProvider }>;
  },
  async deleteProviderCredential(
    providerId: AIProviderId,
  ): Promise<{ provider: AIWorkspaceProvider }> {
    return request(`/ai/providers/${encodeURIComponent(providerId)}/credential`, {
      method: "DELETE",
    }) as Promise<{ provider: AIWorkspaceProvider }>;
  },
  async fetchProviderLiveModels(
    providerId: AIProviderId,
    body: { apiKey?: string; accountId?: string } = {},
  ): Promise<AIProviderLiveModels> {
    return request(`/ai/providers/${encodeURIComponent(providerId)}/fetch-models`, {
      method: "POST",
      body,
    }) as Promise<AIProviderLiveModels>;
  },
  async conversations(): Promise<{ conversations: AIWorkspaceConversation[] }> {
    return request("/ai/conversations") as Promise<{
      conversations: AIWorkspaceConversation[];
    }>;
  },
  async createConversation(
    body: { title?: string; provider?: string; model?: string } = {},
  ): Promise<{ conversation: AIWorkspaceConversation }> {
    return request("/ai/conversations", {
      method: "POST",
      body,
    }) as Promise<{ conversation: AIWorkspaceConversation }>;
  },
  async conversation(
    id: string,
  ): Promise<{
    conversation: AIWorkspaceConversation;
    messages: Array<{
      id: string;
      role: "user" | "assistant" | "system";
      parts: unknown[];
      createdAt: string;
    }>;
    files: AIWorkspaceFile[];
  }> {
    return request(`/ai/conversations/${encodeURIComponent(id)}`) as Promise<{
      conversation: AIWorkspaceConversation;
      messages: Array<{
        id: string;
        role: "user" | "assistant" | "system";
        parts: unknown[];
        createdAt: string;
      }>;
      files: AIWorkspaceFile[];
    }>;
  },
  async updateConversation(
    id: string,
    body: { title?: string; provider?: string; model?: string },
  ): Promise<{ conversation: AIWorkspaceConversation }> {
    return request(`/ai/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }) as Promise<{ conversation: AIWorkspaceConversation }>;
  },
  async deleteConversation(id: string) {
    return request(`/ai/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
  async usage(): Promise<AIWorkspaceUsage> {
    return request("/ai/usage") as Promise<AIWorkspaceUsage>;
  },

  async workersAICapabilities() {
    return request("/ai/workers/capabilities") as Promise<Record<string, unknown>>;
  },
  async embedTexts(texts: string[]) {
    return request("/ai/workers/embeddings", {
      method: "POST",
      body: { texts },
    }) as Promise<{
      model: string;
      dimensions: number;
      embeddings: number[][];
      estimatedQuotaUnits: number;
    }>;
  },
  async rerankDocuments(query: string, documents: string[], topN = 4) {
    return request("/ai/workers/rerank", {
      method: "POST",
      body: { query, documents, topN },
    }) as Promise<{
      model: string;
      results: Array<{ originalIndex: number }>;
      estimatedQuotaUnits: number;
    }>;
  },
  async transcribeAudio(file: File, language: "fa" | "en" = "fa") {
    const form = new FormData();
    form.append("file", file);
    form.append("language", language);
    const headers: Record<string, string> = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/ai/workers/transcribe`, {
      method: "POST",
      headers,
      body: form,
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string }).error || "رونویسی صوت ناموفق بود.",
        { cause: { status: res.status, data } },
      );
    }
    return data as {
      text: string;
      language: string;
      durationSeconds: number;
      model: string;
      estimatedQuotaUnits: number;
    };
  },
  async uploadFile(file: File, conversationId?: string) {
    const form = new FormData();
    form.append("file", file);
    if (conversationId) form.append("conversationId", conversationId);
    const headers: Record<string, string> = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/ai/files`, {
      method: "POST",
      headers,
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string }).error || "بارگذاری فایل ناموفق بود.",
        { cause: { status: res.status, data } },
      );
    }
    return data as { file: AIWorkspaceFile };
  },
  async downloadFile(id: string) {
    const headers: Record<string, string> = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/ai/files/${encodeURIComponent(id)}`, {
      method: "GET",
      headers,
      credentials: "include",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(
        (data as { error?: string }).error || "دریافت فایل ناموفق بود.",
        { cause: { status: res.status, data } },
      );
    }
    return res.blob();
  },
  async deleteFile(id: string) {
    return request(`/ai/files/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  async images(conversationId?: string): Promise<{ files: AIWorkspaceFile[] }> {
    const query = conversationId
      ? `?conversationId=${encodeURIComponent(conversationId)}`
      : "";
    return request(`/ai/images${query}`) as Promise<{ files: AIWorkspaceFile[] }>;
  },
  async generateImage(
    body: {
      conversationId?: string;
      prompt: string;
      provider?: AIProviderId;
      model?: string;
      referenceFileIds?: string[];
      width?: number;
      height?: number;
      steps?: number;
      guidance?: number;
      requestKey?: string;
    },
  ): Promise<{
    file: AIWorkspaceFile;
    reused: boolean;
    provider: AIProviderId;
    model: string;
    width: number;
    height: number;
    estimatedQuotaUnits: number;
  }> {
    type ImageResult = {
      file: AIWorkspaceFile;
      reused: boolean;
      provider: AIProviderId;
      model: string;
      width: number;
      height: number;
      estimatedQuotaUnits: number;
    };
    type QueuedResponse = { job?: { id: string; status: string } };
    const response = await request("/ai/images/generate", {
      method: "POST",
      body,
    }) as ImageResult & QueuedResponse;
    if (!response.job?.id) return response as ImageResult;

    const deadline = Date.now() + 6 * 60 * 1000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      const state = await request(
        `/ai/images/jobs/${encodeURIComponent(response.job.id)}`,
      ) as {
        job: { status: string; errorMessage?: string | null };
        file: AIWorkspaceFile | null;
        provider?: AIProviderId | null;
        model?: string | null;
        width?: number;
        height?: number;
        estimatedQuotaUnits?: number;
        reused?: boolean;
      };
      if (state.job.status === "completed" && state.file) {
        return {
          file: state.file,
          reused: Boolean(state.reused),
          provider: state.provider || response.provider,
          model: state.model || response.model,
          width: state.width || body.width || 1024,
          height: state.height || body.height || 1024,
          estimatedQuotaUnits: state.estimatedQuotaUnits || 0,
        };
      }
      if (state.job.status === "failed") {
        throw new Error(state.job.errorMessage || "تولید تصویر در صف ناموفق بود.");
      }
    }
    throw new Error(`درخواست تصویر همچنان در صف پردازش است. شناسه: ${response.job.id}`);
  },

  // Memory management
  async memoryTypes(): Promise<{ types: AIMemoryTypeInfo[]; categories: string[] }> {
    return request("/ai/memory/types") as Promise<{ types: AIMemoryTypeInfo[]; categories: string[] }>;
  },
  async memories(params: {
    type?: string;
    category?: string;
    conversationId?: string;
    minImportance?: number;
    minConfidence?: number;
    includeExpired?: boolean;
    limit?: number;
    offset?: number;
    search?: string;
  } = {}): Promise<{ memories: AIWorkspaceMemory[]; total: number }> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) searchParams.set(key, String(value));
    });
    const query = searchParams.toString();
    return request(`/ai/memory${query ? `?${query}` : ""}`) as Promise<{ memories: AIWorkspaceMemory[]; total: number }>;
  },
  async createMemory(body: {
    conversationId?: string;
    type: string;
    category?: string;
    content: string;
    sourceMessageId?: string;
    confidence?: number;
    importance?: number;
    expiresAt?: string;
    metadata?: Record<string, unknown>;
    deduplicate?: boolean;
  }): Promise<{ memory: AIWorkspaceMemory }> {
    return request("/ai/memory", {
      method: "POST",
      body,
    }) as Promise<{ memory: AIWorkspaceMemory }>;
  },
  async getMemory(id: string): Promise<{ memory: AIWorkspaceMemory }> {
    return request(`/ai/memory/${encodeURIComponent(id)}`) as Promise<{ memory: AIWorkspaceMemory }>;
  },
  async updateMemory(
    id: string,
    body: {
      content?: string;
      type?: string;
      category?: string | null;
      confidence?: number;
      importance?: number;
      expiresAt?: string | null;
      metadata?: Record<string, unknown> | null;
    },
  ): Promise<{ memory: AIWorkspaceMemory }> {
    return request(`/ai/memory/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
    }) as Promise<{ memory: AIWorkspaceMemory }>;
  },
  async deleteMemory(id: string): Promise<void> {
    await request(`/ai/memory/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  async deleteAllMemories(confirm: boolean): Promise<{ deleted: number }> {
    return request("/ai/memory", {
      method: "DELETE",
      body: { confirm },
    }) as Promise<{ deleted: number }>;
  },
};
