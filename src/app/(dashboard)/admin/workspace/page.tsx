"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  DefaultChatTransport,
  type UIMessage,
} from "ai";
import { useChat } from "@ai-sdk/react";
import {
  AlertCircle,
  ArrowDown,
  Brain,
  Check,
  CircleCheck,
  Copy,
  Download,
  Edit2,
  FileText,
  History,
  ImagePlus,
  KeyRound,
  Loader2,
  MessageSquarePlus,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { api, getAccessToken } from "@/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { cn } from "@/lib/utils";
import {
  downloadWorkspaceFile,
  PrivateImage,
  WorkspaceMessage,
} from "@/components/admin/ai-workspace/WorkspaceMessage";
import { WorkspaceSidebar } from "@/components/admin/ai-workspace/WorkspaceSidebar";
import { ChatComposer } from "@/components/admin/ai-workspace/ChatComposer";
import {
  ACCEPTED_WORKSPACE_FILE_MIME_TYPES,
  MAX_WORKSPACE_FILE_SIZE,
  type PendingAttachment,
  type WorkspaceTab,
} from "@/components/admin/ai-workspace/types";
import type {
  AIWorkspaceConversation,
  AIWorkspaceFile,
  AIWorkspaceProvider,
  AIWorkspaceUsage,
  AIWorkspaceMemory,
  AIMemoryTypeInfo,
} from "@/types/ai-workspace";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "خطای پیش‌بینی‌نشده رخ داد.";
}

function formatDate(value?: string) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

const CHAT_SUGGESTIONS = [
  {
    icon: Search,
    title: "جستجو در کاتالوگ",
    prompt: "مدل‌های شید مشکی موجود را پیدا کن و مشخصاتشان را مقایسه کن.",
  },
  {
    icon: Sparkles,
    title: "پیشنهاد برای فضای روشن",
    prompt: "برای پذیرایی روشن با نور عصر چه پرده‌ای پیشنهاد می‌کنی؟",
  },
  {
    icon: ImagePlus,
    title: "ایدهٔ تصویری",
    prompt: "یک ایدهٔ چیدمان برای پردهٔ کرم در اتاق نشیمن مینیمال بده.",
  },
  {
    icon: Brain,
    title: "راهنمای انتخاب",
    prompt: "تفاوت پارچهٔ لینن و مخمل برای پردهٔ نورگیر چیست؟",
  },
] as const;

const IMAGE_SUGGESTIONS = [
  "پردهٔ شید مشکی در پذیرایی مینیمال با نور عصر",
  "پردهٔ مخمل سبز در اتاق مطالعه با نور گرم",
  "پارچهٔ لینن کرم با سایه‌های طبیعی روی پنجره",
  "پردهٔ رول چوبی در دفتر کار مدرن",
] as const;

const IMAGE_SIZES = [
  { width: 1024, height: 1024, label: "۱۰۲۴ مربع", icon: Square },
  { width: 768, height: 768, label: "۷۶۸ مربع", icon: Square },
  { width: 512, height: 512, label: "۵۱۲ مربع", icon: Square },
  { width: 1024, height: 768, label: "افقی", icon: RectangleHorizontal },
  { width: 768, height: 1024, label: "عمودی", icon: RectangleVertical },
] as const;

const MEMORY_CATEGORIES = [
  { value: "curtain_catalog", label: "کاتالوگ پرده" },
  { value: "shop_accessories", label: "فروشگاه اکسسوری" },
  { value: "projects", label: "پروژه‌ها" },
  { value: "user_preferences", label: "ترجیحات کاربر" },
  { value: "installation", label: "نصب و راه‌اندازی" },
  { value: "pricing", label: "قیمت‌گذاری" },
  { value: "technical_specs", label: "مشخصات فنی" },
  { value: "general", label: "عمومی" },
] as const;

const MEMORY_TYPE_ICONS = {
  preference: Sparkles,
  fact: Check,
  project_context: Brain,
  communication_style: MessageSquarePlus,
  decision: CircleCheck,
  correction: Wrench,
} as const;

const MEMORY_TYPE_TONES = {
  preference: "bg-amber-500/10 text-amber-300",
  fact: "bg-sky-500/10 text-sky-300",
  project_context: "bg-emerald-500/10 text-emerald-300",
  communication_style: "bg-purple-500/10 text-purple-300",
  decision: "bg-teal-500/10 text-teal-300",
  correction: "bg-rose-500/10 text-rose-300",
} as const;

const HEADER_TITLES: Record<WorkspaceTab, string> = {
  chat: "گفتگوی جدید",
  images: "استودیوی تصویر",
  memory: "حافظهٔ دستیار",
  audio: "گفتار به متن",
};

export default function AIWorkspacePage() {
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai/chat",
        headers: () => {
          const headers: Record<string, string> = {};
          const token = getAccessToken();
          if (token) headers.Authorization = `Bearer ${token}`;
          return headers;
        },
      }),
    [],
  );

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    status,
    error: chatError,
    clearError,
  } = useChat({
    transport,
    onFinish: () => {
      void refreshUsage().catch(() => {});
      void refreshConversations().catch(() => {});
    },
  });

  const [providers, setProviders] = useState<AIWorkspaceProvider[]>([]);
  const [selectedModelKey, setSelectedModelKey] = useState("auto");
  const [conversations, setConversations] = useState<AIWorkspaceConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [usage, setUsage] = useState<AIWorkspaceUsage | null>(null);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sendingFiles, setSendingFiles] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("chat");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [conversationToDelete, setConversationToDelete] =
    useState<AIWorkspaceConversation | null>(null);

  const [imagePrompt, setImagePrompt] = useState("");
  const [selectedImageModel, setSelectedImageModel] = useState("auto");
  const [imageWidth, setImageWidth] = useState(1024);
  const [imageHeight, setImageHeight] = useState(1024);
  const [imageReferences, setImageReferences] = useState<AIWorkspaceFile[]>([]);
  const [imageOutputs, setImageOutputs] = useState<AIWorkspaceFile[]>([]);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [uploadingReferences, setUploadingReferences] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioTranscript, setAudioTranscript] = useState("");
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [transcribingAudio, setTranscribingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioCopied, setAudioCopied] = useState(false);

  const [memoryTypes, setMemoryTypes] = useState<AIMemoryTypeInfo[]>([]);
  const [memories, setMemories] = useState<AIWorkspaceMemory[]>([]);
  const [memoryTotal, setMemoryTotal] = useState(0);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const memoryOffsetRef = useRef(0);
  const [memorySearch, setMemorySearch] = useState("");
  const [memoryFilterType, setMemoryFilterType] = useState<string>("");
  const [memoryFilterCategory, setMemoryFilterCategory] = useState<string>("");
  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [editingMemory, setEditingMemory] = useState<AIWorkspaceMemory | null>(null);
  const [memoryFormData, setMemoryFormData] = useState({
    type: "preference" as AIWorkspaceMemory["type"],
    category: "",
    content: "",
    confidence: 0.8,
    importance: 3,
  });
  const [memoryFormError, setMemoryFormError] = useState<string | null>(null);
  const [memoryToDelete, setMemoryToDelete] = useState<AIWorkspaceMemory | null>(null);
  const [clearMemoriesOpen, setClearMemoriesOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatContentRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const programmaticScrollRef = useRef(false);

  const pinChatToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const element = chatScrollRef.current;
    if (!element) return;
    if (behavior !== "auto") {
      element.scrollTo({ top: element.scrollHeight, behavior });
      return;
    }
    const previous = element.scrollTop;
    element.scrollTop = element.scrollHeight;
    if (element.scrollTop !== previous) programmaticScrollRef.current = true;
  }, []);

  const configuredProviders = useMemo(
    () => providers.filter((provider) => provider.configured),
    [providers],
  );

  const chatModelProviders = useMemo(
    () =>
      configuredProviders.filter((provider) =>
        provider.models.some((model) => model.supportsTools),
      ),
    [configuredProviders],
  );

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const selectedModel = useMemo(() => {
    if (selectedModelKey === "auto") return null;
    for (const provider of chatModelProviders) {
      const model = provider.models.find(
        (item) => provider.id + "::" + item.id === selectedModelKey && item.supportsTools,
      );
      if (model) return { provider: provider.id, model: model.id };
    }
    return null;
  }, [chatModelProviders, selectedModelKey]);

  const selectedModelDetails = selectedModel
    ? {
        provider: chatModelProviders.find((provider) => provider.id === selectedModel.provider),
        model: chatModelProviders
          .find((provider) => provider.id === selectedModel.provider)
          ?.models.find((model) => model.id === selectedModel.model),
      }
    : null;

  const isUnavailablePinnedModel = selectedModelKey !== "auto" && !selectedModel;

  const availableImageModels = useMemo(
    () =>
      configuredProviders
        .flatMap((provider) =>
          provider.imageModels
            .filter((model) => imageReferences.length === 0 || model.supportsReferences)
            .map((model) => ({
              provider: provider.id,
              providerLabel: provider.label,
              ...model,
            })),
        )
        .sort((a, b) => (a.qualityRank ?? 99) - (b.qualityRank ?? 99)),
    [configuredProviders, imageReferences.length],
  );

  const effectiveSelectedImageModel =
    selectedImageModel !== "auto" &&
    availableImageModels.some((model) => selectedImageModel === model.provider + "::" + model.id)
      ? selectedImageModel
      : "auto";

  const pinnedImageModel = availableImageModels.find(
    (model) => selectedImageModel === model.provider + "::" + model.id,
  );
  const isUnavailablePinnedImageModel =
    selectedImageModel !== "auto" && effectiveSelectedImageModel === "auto";

  const isStreaming = status === "submitted" || status === "streaming";
  const currentConversation = conversations.find(
    (conversation) => conversation.id === conversationId,
  );

  const headerTitle =
    activeTab === "chat"
      ? currentConversation?.title || HEADER_TITLES.chat
      : HEADER_TITLES[activeTab];

  const modelSummary = selectedModel && selectedModelDetails?.model
    ? `${selectedModelDetails.provider?.label || selectedModel.provider} · ${selectedModelDetails.model.label}`
    : isUnavailablePinnedModel
      ? "مدل قبلی در دسترس نیست؛ خودکار فعال شد"
      : "انتخاب خودکار کیفیت‌محور";

  async function refreshConversations() {
    const result = await api.ai.conversations();
    setConversations(result.conversations);
    return result.conversations;
  }

  async function refreshUsage() {
    const result = await api.ai.usage();
    setUsage(result);
  }

  async function refreshImages(id?: string | null) {
    const result = await api.ai.images(id || undefined);
    setImageOutputs(result.files);
  }

  const loadMemories = useCallback(
    async (append = false) => {
      setMemoryLoading(true);
      setMemoryError(null);
      const offset = append ? memoryOffsetRef.current : 0;
      try {
        const result = await api.ai.memories({
          type: memoryFilterType || undefined,
          category: memoryFilterCategory || undefined,
          search: memorySearch || undefined,
          limit: 20,
          offset,
        });
        if (append) {
          setMemories((current) => [...current, ...result.memories]);
        } else {
          setMemories(result.memories);
        }
        setMemoryTotal(result.total);
        memoryOffsetRef.current = offset + result.memories.length;
      } catch (err) {
        setMemoryError(errorMessage(err));
      } finally {
        setMemoryLoading(false);
      }
    },
    [
      memoryFilterType,
      memoryFilterCategory,
      memorySearch,
      setMemoryLoading,
      setMemoryError,
      setMemories,
      setMemoryTotal,
    ],
  );

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const createMemory = useCallback(async () => {
    setMemoryFormError(null);
    try {
      await api.ai.createMemory({
        conversationId: conversationId || undefined,
        ...memoryFormData,
        deduplicate: true,
      });
      setShowMemoryForm(false);
      setMemoryFormData({
        type: "preference",
        category: "",
        content: "",
        confidence: 0.8,
        importance: 3,
      });
      await loadMemories(false);
    } catch (err) {
      setMemoryFormError(errorMessage(err));
    }
  }, [conversationId, memoryFormData, loadMemories, setMemoryFormError, setShowMemoryForm]);

  const updateMemory = useCallback(async () => {
    if (!editingMemory) return;
    setMemoryFormError(null);
    try {
      await api.ai.updateMemory(editingMemory.id, memoryFormData);
      setEditingMemory(null);
      setMemoryFormData({
        type: "preference",
        category: "",
        content: "",
        confidence: 0.8,
        importance: 3,
      });
      await loadMemories(false);
    } catch (err) {
      setMemoryFormError(errorMessage(err));
    }
  }, [
    editingMemory,
    memoryFormData,
    loadMemories,
    setMemoryFormData,
    setMemoryFormError,
    setEditingMemory,
  ]);

  const deleteMemory = useCallback(
    async (id: string) => {
      try {
        await api.ai.deleteMemory(id);
        setMemories((current) => current.filter((memory) => memory.id !== id));
        setMemoryTotal((current) => Math.max(0, current - 1));
      } catch (err) {
        setMemoryError(errorMessage(err));
        throw err;
      }
    },
    [setMemories, setMemoryTotal, setMemoryError],
  );

  const clearAllMemories = useCallback(async () => {
    try {
      await api.ai.deleteAllMemories(true);
      setMemories([]);
      setMemoryTotal(0);
      memoryOffsetRef.current = 0;
    } catch (err) {
      setMemoryError(errorMessage(err));
      throw err;
    }
  }, [setMemories, setMemoryTotal, setMemoryError]);

  const startEditMemory = useCallback(
    (memory: AIWorkspaceMemory) => {
      setEditingMemory(memory);
      setMemoryFormData({
        type: memory.type,
        category: memory.category || "",
        content: memory.content,
        confidence: memory.confidence,
        importance: memory.importance,
      });
      setShowMemoryForm(true);
    },
    [setEditingMemory, setMemoryFormData, setShowMemoryForm],
  );

  const cancelMemoryForm = useCallback(() => {
    setShowMemoryForm(false);
    setEditingMemory(null);
    setMemoryFormData({
      type: "preference",
      category: "",
      content: "",
      confidence: 0.8,
      importance: 3,
    });
    setMemoryFormError(null);
  }, [setShowMemoryForm, setEditingMemory, setMemoryFormData, setMemoryFormError]);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      api.ai.providers(),
      api.ai.conversations(),
      api.ai.usage(),
      api.ai.memoryTypes(),
    ])
      .then(([providerResult, conversationResult, usageResult, memoryTypesResult]) => {
        if (!active) return;
        if (providerResult.status === "fulfilled") {
          setProviders(providerResult.value.providers);
        } else {
          setWorkspaceError(errorMessage(providerResult.reason));
        }
        if (conversationResult.status === "fulfilled") {
          setConversations(conversationResult.value.conversations);
        }
        if (usageResult.status === "fulfilled") {
          setUsage(usageResult.value);
        }
        if (memoryTypesResult.status === "fulfilled") {
          setMemoryTypes(memoryTypesResult.value.types);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== "memory") return;
    memoryOffsetRef.current = 0;
    // Loading memories is the external synchronization this effect exists for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMemories();
  }, [activeTab, memoryFilterType, memoryFilterCategory, memorySearch, loadMemories]);

  useEffect(() => {
    if (!nearBottomRef.current) return;
    pinChatToBottom("auto");
  }, [messages, isStreaming, pinChatToBottom]);

  // Keep the viewport pinned while content grows asynchronously (streaming
  // tokens, image previews, tool details). scrollIntoView alone fires before
  // those layout changes, which used to leave the newest reply off-screen.
  useEffect(() => {
    if (activeTab !== "chat") return;
    const scrollElement = chatScrollRef.current;
    const contentElement = chatContentRef.current;
    if (!scrollElement || !contentElement) return;

    const observer = new ResizeObserver(() => {
      if (!nearBottomRef.current) return;
      pinChatToBottom("auto");
    });
    observer.observe(contentElement);
    return () => observer.disconnect();
  }, [activeTab, loading, loadingConversation, messages.length, pinChatToBottom]);

  useEffect(() => {
    if (activeTab !== "chat" || loading) return;
    if (typeof window === "undefined" || window.innerWidth < 768) return;
    const frame = window.requestAnimationFrame(() => textareaRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab, conversationId, loading]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(min-width: 1280px)");
    const closeOnDesktop = () => {
      if (media.matches) setMobileSidebarOpen(false);
    };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  async function ensureConversation() {
    if (conversationId) return conversationId;
    const result = await api.ai.createConversation({});
    setConversationId(result.conversation.id);
    setConversations((current) => [result.conversation, ...current]);
    return result.conversation.id;
  }

  function resetComposer() {
    setInput("");
    setAttachments((current) => {
      current.forEach((item) => {
        if (item.preview) URL.revokeObjectURL(item.preview);
      });
      return [];
    });
  }

  function startNewChat() {
    if (isStreaming) void stop();
    setConversationId(null);
    setSelectedModelKey("auto");
    setMessages([]);
    setImageReferences([]);
    setImageOutputs([]);
    setImagePrompt("");
    setImageWidth(1024);
    setImageHeight(1024);
    setWorkspaceError(null);
    setImageError(null);
    setAudioError(null);
    clearError();
    setActiveTab("chat");
    setMobileSidebarOpen(false);
    setShowScrollButton(false);
    nearBottomRef.current = true;
    resetComposer();
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }

  async function openConversation(id: string) {
    if (id === conversationId) {
      setActiveTab("chat");
      setMobileSidebarOpen(false);
      return;
    }
    if (isStreaming) void stop();
    setLoadingConversation(true);
    setWorkspaceError(null);
    setImageError(null);
    setActiveTab("chat");
    setMobileSidebarOpen(false);
    nearBottomRef.current = true;
    resetComposer();
    try {
      const result = await api.ai.conversation(id);
      setConversationId(result.conversation.id);
      setMessages(result.messages as UIMessage[]);
      setImageReferences(
        result.files
          .filter((file) => file.kind === "input" && file.mimeType.startsWith("image/"))
          .slice(0, 4),
      );
      await refreshImages(result.conversation.id);
      window.requestAnimationFrame(() => pinChatToBottom("auto"));
    } catch (err) {
      setWorkspaceError(errorMessage(err));
    } finally {
      setLoadingConversation(false);
    }
  }

  async function removeConversation(id: string) {
    try {
      await api.ai.deleteConversation(id);
      const next = conversations.filter((conversation) => conversation.id !== id);
      setConversations(next);
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
        setImageReferences([]);
        setImageOutputs([]);
      }
    } catch (err) {
      setWorkspaceError(errorMessage(err));
      throw err;
    }
  }

  function addAttachments(files: FileList | File[]) {
    const candidates = Array.from(files);
    if (!candidates.length) return;
    const rejected = candidates.filter(
      (file) =>
        file.size > MAX_WORKSPACE_FILE_SIZE ||
        !ACCEPTED_WORKSPACE_FILE_MIME_TYPES.has(file.type),
    );
    const slots = Math.max(0, 4 - attachments.length);
    const accepted = candidates
      .filter(
        (file) =>
          file.size <= MAX_WORKSPACE_FILE_SIZE &&
          ACCEPTED_WORKSPACE_FILE_MIME_TYPES.has(file.type),
      )
      .slice(0, slots);

    if (rejected.length) {
      setWorkspaceError(
        "حداکثر حجم هر فایل ۱۲ مگابایت است و فقط تصویر، متن، CSV، JSON و PDF پذیرفته می‌شود.",
      );
    } else if (accepted.length < candidates.length) {
      setWorkspaceError("حداکثر ۴ فایل می‌توانید به هر پیام پیوست کنید.");
    } else {
      setWorkspaceError(null);
    }

    if (!accepted.length) return;
    setAttachments((current) => [
      ...current,
      ...accepted.map((file) => ({
        key: `${file.name}-${file.lastModified}-${Math.random()}`,
        file,
        preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      })),
    ]);
  }

  function removeAttachment(key: string) {
    setAttachments((current) => {
      const target = current.find((item) => item.key === key);
      if (target?.preview) URL.revokeObjectURL(target.preview);
      return current.filter((item) => item.key !== key);
    });
  }

  async function submitChat(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if ((!text && !attachments.length) || isStreaming || sendingFiles) return;
    if (!chatModelProviders.length) {
      setWorkspaceError("هیچ مدل گفتگوی Free پیکربندی نشده است.");
      return;
    }

    setWorkspaceError(null);
    clearError();
    setSendingFiles(true);
    try {
      const id = await ensureConversation();
      const fileParts = [] as Array<{
        type: "file";
        mediaType: string;
        filename: string;
        url: string;
      }>;
      for (const attachment of attachments) {
        const uploaded = await api.ai.uploadFile(attachment.file, id);
        fileParts.push({
          type: "file",
          mediaType: uploaded.file.mimeType,
          filename: uploaded.file.name,
          url: uploaded.file.url,
        });
      }

      const parts = [...fileParts, ...(text ? [{ type: "text" as const, text }] : [])];
      nearBottomRef.current = true;
      setShowScrollButton(false);
      resetComposer();
      await sendMessage(
        { role: "user", parts },
        {
          body: {
            conversationId: id,
            ...(selectedModel
              ? { provider: selectedModel.provider, model: selectedModel.model }
              : {}),
          },
        },
      );
    } catch (err) {
      setWorkspaceError(errorMessage(err));
    } finally {
      setSendingFiles(false);
    }
  }

  async function regenerateLast() {
    if (isStreaming || !conversationId) return;
    setWorkspaceError(null);
    clearError();
    try {
      await regenerate({
        body: {
          conversationId,
          ...(selectedModel
            ? { provider: selectedModel.provider, model: selectedModel.model }
            : {}),
        },
      });
    } catch (err) {
      setWorkspaceError(errorMessage(err));
    }
  }

  async function uploadReferences(files: FileList | null) {
    const selectedFiles = files ? Array.from(files) : [];
    if (!selectedFiles.length || uploadingReferences) return;
    setImageError(null);
    setUploadingReferences(true);
    const available = Math.max(0, 4 - imageReferences.length);
    const images = selectedFiles.filter(
      (file) => file.type.startsWith("image/") && file.size <= MAX_WORKSPACE_FILE_SIZE,
    );
    const selected = images.slice(0, available);
    if (selected.length < selectedFiles.length) {
      setImageError(
        selectedFiles.length > available
          ? "حداکثر ۴ تصویر مرجع مجاز است."
          : "فقط تصویر تا حجم ۱۲ مگابایت پذیرفته می‌شود.",
      );
    }
    if (!selected.length) {
      setUploadingReferences(false);
      return;
    }
    try {
      const id = await ensureConversation();
      const uploaded: AIWorkspaceFile[] = [];
      for (const file of selected) {
        const result = await api.ai.uploadFile(file, id);
        uploaded.push(result.file);
      }
      setImageReferences((current) => [...current, ...uploaded]);
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setUploadingReferences(false);
    }
  }

  async function generateImage() {
    const prompt = imagePrompt.trim();
    if (!prompt || generatingImage) return;
    if (!configuredProviders.length) {
      setImageError("هیچ ارائه‌دهندهٔ Free پیکربندی نشده است.");
      return;
    }
    setGeneratingImage(true);
    setImageError(null);
    try {
      const id = await ensureConversation();
      const result = await api.ai.generateImage({
        conversationId: id,
        prompt,
        ...(effectiveSelectedImageModel !== "auto"
          ? {
              provider: effectiveSelectedImageModel.split("::")[0] as AIWorkspaceProvider["id"],
              model: effectiveSelectedImageModel.split("::").slice(1).join("::"),
            }
          : {}),
        referenceFileIds: imageReferences.map((file) => file.id),
        width: imageWidth,
        height: imageHeight,
        requestKey:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `image-${Date.now()}-${Math.random()}`,
      });
      setImageOutputs((current) => [
        result.file,
        ...current.filter((file) => file.id !== result.file.id),
      ]);
      await Promise.all([refreshUsage(), refreshImages(id)]);
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setGeneratingImage(false);
    }
  }

  function selectImageAsReference(file: AIWorkspaceFile) {
    if (imageReferences.length >= 4) {
      setImageError("حداکثر ۴ تصویر مرجع مجاز است.");
      return;
    }
    setImageReferences((current) => [...current, file]);
    setImagePrompt(
      (current) =>
        current || "این تصویر را به‌عنوان مرجع، با حفظ سبک و جزئیات، ویرایش کن.",
    );
    setImageError(null);
  }

  async function transcribeAudio() {
    if (!audioFile || transcribingAudio) return;
    setTranscribingAudio(true);
    setAudioError(null);
    setAudioTranscript("");
    setAudioDuration(null);
    setAudioCopied(false);
    try {
      const result = await api.ai.transcribeAudio(audioFile, "fa");
      setAudioTranscript(result.text);
      setAudioDuration(result.durationSeconds);
      await refreshUsage();
    } catch (err) {
      setAudioError(errorMessage(err));
    } finally {
      setTranscribingAudio(false);
    }
  }

  function copyTranscript() {
    if (!audioTranscript) return;
    void navigator.clipboard
      .writeText(audioTranscript)
      .then(() => {
        setAudioCopied(true);
        window.setTimeout(() => setAudioCopied(false), 1800);
      })
      .catch(() => setAudioCopied(false));
  }

  function downloadTranscript() {
    if (!audioTranscript) return;
    const blob = new Blob([audioTranscript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function handleChatScroll(event: React.UIEvent<HTMLDivElement>) {
    // Programmatic pins fire a scroll event after the content has already
    // grown; consuming it here prevents the automatic pin from being
    // mistaken for the user scrolling away from the newest message.
    if (programmaticScrollRef.current) {
      programmaticScrollRef.current = false;
      nearBottomRef.current = true;
      setShowScrollButton(false);
      return;
    }
    const element = event.currentTarget;
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    nearBottomRef.current = distance < 120;
    setShowScrollButton(distance > 220);
  }

  function scrollToBottom() {
    nearBottomRef.current = true;
    setShowScrollButton(false);
    pinChatToBottom("smooth");
  }

  function applySuggestion(prompt: string) {
    setInput(prompt);
    setActiveTab("chat");
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }

  const connectionMessage =
    providers.find((provider) => provider.configurationMessage)?.configurationMessage ||
    "هنوز هیچ ارائه‌دهنده‌ای متصل نیست.";

  if (loading) {
    return (
      <div
        className="-m-3 flex h-[calc(100dvh-3rem)] overflow-hidden bg-background lg:-m-4"
        role="status"
        aria-busy="true"
        aria-label="در حال آماده‌سازی فضای کاری هوش مصنوعی"
      >
        <div className="hidden w-[292px] shrink-0 flex-col gap-3 border-l border-border/40 bg-card/20 p-3 xl:flex">
          <div className="h-10 w-32 animate-pulse rounded-xl bg-secondary/60" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-secondary/40" />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-10 w-full animate-pulse rounded-lg bg-secondary/30"
                style={{ opacity: 1 - index * 0.12 }}
              />
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-14 items-center gap-3 border-b border-border/40 px-4">
            <div className="h-7 w-7 animate-pulse rounded-lg bg-secondary/60" />
            <div className="h-4 w-40 animate-pulse rounded bg-secondary/50" />
          </div>
          <div className="flex flex-1 items-center justify-center px-4">
            <div className="w-full max-w-2xl text-center">
              <div className="mx-auto h-14 w-14 animate-pulse rounded-2xl bg-primary/15" />
              <div className="mx-auto mt-5 h-6 w-64 max-w-full animate-pulse rounded bg-secondary/50" />
              <div className="mx-auto mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-secondary/30" />
              <div className="mt-8 grid gap-2 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-16 animate-pulse rounded-2xl border border-border/40 bg-card/30"
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="mx-auto w-full max-w-3xl px-4 pb-5">
            <div className="h-28 animate-pulse rounded-[26px] border border-border/40 bg-card/40" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="-m-3 flex h-[calc(100dvh-3rem)] overflow-hidden bg-background lg:-m-4"
    >
      <input
        ref={referenceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(event) => {
          void uploadReferences(event.target.files);
          event.target.value = "";
        }}
      />

      {desktopSidebarOpen ? (
        <aside className="hidden w-[292px] shrink-0 border-l border-border/40 xl:block">
          <WorkspaceSidebar
            tab={activeTab}
            onTabChange={(tab) => {
              setActiveTab(tab);
              setMobileSidebarOpen(false);
            }}
            conversations={conversations}
            activeConversationId={conversationId}
            onSelectConversation={(id) => void openConversation(id)}
            onDeleteConversation={(id) => {
              const target = conversations.find((conversation) => conversation.id === id);
              if (target) setConversationToDelete(target);
            }}
            onNewChat={startNewChat}
            usage={usage}
            configuredProviderCount={configuredProviders.length}
            idPrefix="desktop"
          />
        </aside>
      ) : null}

      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="relative z-20 flex h-14 shrink-0 items-center gap-1.5 border-b border-border/40 bg-background/85 px-2 backdrop-blur sm:px-4">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-foreground xl:hidden"
            aria-label="باز کردن تاریخچه و ابزارها"
          >
            <History className="h-4.5 w-4.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setDesktopSidebarOpen((open) => !open)}
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-foreground xl:flex"
            aria-label={
              desktopSidebarOpen ? "جمع‌کردن نوار گفتگوها" : "باز کردن نوار گفتگوها"
            }
            aria-expanded={desktopSidebarOpen}
          >
            {desktopSidebarOpen ? (
              <PanelRightClose className="h-4 w-4" aria-hidden />
            ) : (
              <PanelRightOpen className="h-4 w-4" aria-hidden />
            )}
          </button>

          <span className="hidden h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[hsl(var(--gold-light))] via-[hsl(var(--gold))] to-[hsl(var(--gold-dark))] text-[hsl(var(--primary-foreground))] sm:grid xl:hidden">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
          </span>

          <div className="min-w-0 flex-1">
            <h1 className="max-w-[42vw] truncate font-display text-[13px] font-bold text-foreground sm:max-w-none sm:text-sm">
              {headerTitle}
            </h1>
            <p className="hidden max-w-[44vw] truncate text-[10px] text-muted-foreground sm:block lg:max-w-md">
              {activeTab === "chat" ? modelSummary : "همهٔ قابلیت‌ها فقط با مدل‌های Free"}
            </p>
          </div>

          {activeTab === "chat" ? (
            <div className="flex shrink-0 items-center gap-1">
              <Select
                value={selectedModel ? selectedModelKey : "auto"}
                onValueChange={setSelectedModelKey}
                disabled={isStreaming || !chatModelProviders.length}
              >
                <SelectTrigger
                  className="h-9 w-auto max-w-[150px] gap-1.5 rounded-full border-border/60 bg-card/60 px-2.5 text-[11px] text-foreground shadow-none focus:ring-1 sm:max-w-[240px] [&>span]:truncate"
                  aria-label="انتخاب مدل گفتگو"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end" className="max-w-[min(92vw,320px)]">
                  <SelectItem value="auto">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
                      انتخاب خودکار
                    </span>
                  </SelectItem>
                  <SelectSeparator />
                  {chatModelProviders.map((provider) => {
                    const models = provider.models.filter((model) => model.supportsTools);
                    if (!models.length) return null;
                    return (
                      <SelectGroup key={provider.id}>
                        <SelectLabel>{provider.label}</SelectLabel>
                        {models.map((model) => (
                          <SelectItem
                            key={provider.id + "::" + model.id}
                            value={provider.id + "::" + model.id}
                          >
                            {model.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    );
                  })}
                </SelectContent>
              </Select>

              <span className="hidden items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-400 lg:flex">
                <CircleCheck className="h-3 w-3" aria-hidden />
                Free
              </span>

              <button
                type="button"
                onClick={startNewChat}
                className="hidden h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-primary sm:flex"
                aria-label="گفتگوی جدید"
                title="گفتگوی جدید"
              >
                <MessageSquarePlus className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 text-[11px] text-muted-foreground transition hover:border-primary/50 hover:text-primary"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden />
              بازگشت به گفتگو
            </button>
          )}
        </header>

        {workspaceError ? (
          <div className="relative z-30 mx-2 mt-2 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] leading-5 text-destructive sm:mx-4">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">{workspaceError}</span>
            <button
              type="button"
              onClick={() => setWorkspaceError(null)}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
              aria-label="بستن خطا"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        ) : null}

        {activeTab === "chat" ? (
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1">
              <div
                ref={chatScrollRef}
                onScroll={handleChatScroll}
                className="h-full overflow-y-auto overscroll-contain"
              >
                {loadingConversation ? (
                  <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8 sm:px-6">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div key={index} className="flex gap-3">
                        <div className="h-8 w-8 animate-pulse rounded-xl bg-secondary/60" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-24 animate-pulse rounded bg-secondary/50" />
                          <div className="h-4 w-full animate-pulse rounded bg-secondary/30" />
                          <div className="h-4 w-4/5 animate-pulse rounded bg-secondary/25" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : messages.length ? (
                  <div
                    ref={chatContentRef}
                    className="mx-auto w-full max-w-3xl px-3 py-2 sm:px-6 sm:py-4"
                  >
                    {messages.map((message, index) => (
                      <WorkspaceMessage
                        key={message.id}
                        message={message}
                        isLast={index === messages.length - 1}
                        isStreaming={isStreaming}
                        onRegenerate={
                          index === messages.length - 1 && message.role === "assistant"
                            ? () => void regenerateLast()
                            : undefined
                        }
                      />
                    ))}
                    <div ref={messagesEndRef} className="h-2" />
                  </div>
                ) : (
                  <div className="flex min-h-full items-center justify-center px-4 py-8 sm:px-6">
                    <div className="w-full max-w-2xl">
                      <div className="mb-7 text-center">
                        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[hsl(var(--gold-light))] via-[hsl(var(--gold))] to-[hsl(var(--gold-dark))] text-[hsl(var(--primary-foreground))] shadow-[0_18px_50px_-20px_hsl(var(--gold)/0.75)]">
                          <Sparkles className="h-6 w-6" aria-hidden />
                        </span>
                        <h2 className="mt-4 font-display text-2xl font-black text-foreground sm:text-3xl">
                          در چه کاری کمکت کنم؟
                        </h2>
                        <p className="mx-auto mt-2 max-w-lg text-[13px] leading-7 text-muted-foreground">
                          دربارهٔ پرده‌ها، پارچه‌ها، پروژه‌ها و اکسسوری‌ها بپرس؛ یا مستقیم سراغ ساخت تصویر برو.
                        </p>
                      </div>

                      {!chatModelProviders.length ? (
                        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 text-right sm:p-5">
                          <div className="flex items-start gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500/10 text-amber-300">
                              <KeyRound className="h-5 w-5" aria-hidden />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-sm font-bold text-foreground">
                                اتصال یک ارائه‌دهنده لازم است
                              </p>
                              <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
                                {connectionMessage}
                              </p>
                              <Link
                                href="/admin/model-connections"
                                className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/15 hover:text-amber-100"
                              >
                                <KeyRound className="h-3.5 w-3.5" aria-hidden />
                                مدیریت اتصال مدل‌ها
                              </Link>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {CHAT_SUGGESTIONS.map((suggestion) => {
                            const Icon = suggestion.icon;
                            return (
                              <button
                                key={suggestion.title}
                                type="button"
                                onClick={() => applySuggestion(suggestion.prompt)}
                                className="group flex items-start gap-3 rounded-2xl border border-border/50 bg-card/40 p-3.5 text-right transition hover:border-primary/40 hover:bg-primary/[0.04]"
                              >
                                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary/70 text-primary transition group-hover:bg-primary/10">
                                  <Icon className="h-4 w-4" aria-hidden />
                                </span>
                                <span className="min-w-0">
                                  <span className="block text-[12.5px] font-semibold text-foreground">
                                    {suggestion.title}
                                  </span>
                                  <span className="mt-0.5 line-clamp-2 block text-[11px] leading-5 text-muted-foreground">
                                    {suggestion.prompt}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <p className="mt-5 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/70">
                        <CircleCheck className="h-3 w-3 text-emerald-400" aria-hidden />
                        فقط مدل‌های Free · پاسخ‌ها ممکن است نیاز به بازبینی داشته باشند
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {showScrollButton ? (
                <button
                  type="button"
                  onClick={scrollToBottom}
                  className="absolute bottom-4 left-1/2 z-20 flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full border border-border/60 bg-card/95 px-3 text-[10px] text-muted-foreground shadow-lg backdrop-blur transition hover:border-primary/50 hover:text-primary"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                  آخرین پیام
                </button>
              ) : null}
            </div>

            {chatError ? (
              <div className="mx-auto mb-1 flex w-full max-w-3xl items-start gap-2 px-3 text-[11px] text-destructive sm:px-6">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">{errorMessage(chatError)}</span>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    void regenerateLast();
                  }}
                  disabled={!conversationId}
                  className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 font-semibold hover:bg-destructive/10 disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden />
                  تلاش دوباره
                </button>
              </div>
            ) : null}

            <ChatComposer
              input={input}
              onInputChange={setInput}
              onSubmit={submitChat}
              attachments={attachments}
              onAddFiles={addAttachments}
              onRemoveAttachment={removeAttachment}
              isStreaming={isStreaming}
              sendingFiles={sendingFiles}
              onStop={() => void stop()}
              disabled={!chatModelProviders.length}
              disabledMessage="برای شروع گفتگو، ابتدا یک ارائه‌دهندهٔ Free را در «اتصال مدل‌ها» متصل کنید."
              textareaRef={textareaRef}
            />
          </div>
        ) : null}

        {activeTab === "images" ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="max-w-2xl text-[11px] leading-6 text-muted-foreground">
                  تولید و ویرایش با چند مدل Free؛ انتخاب خودکار از باکیفیت‌ترین مدل شروع می‌کند و در صورت خطا به مدل بعدی می‌رود.
                </p>
                {usage ? (
                  <span className="rounded-full border border-border/60 bg-card/50 px-3 py-1.5 text-[10px] text-muted-foreground">
                    تصویر امروز:{" "}
                    <strong className="text-foreground">
                      {usage.used.imageRequests.toLocaleString("fa-IR")}
                    </strong>{" "}
                    از {usage.limits.imageCount.toLocaleString("fa-IR")}
                  </span>
                ) : null}
              </div>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-6">
                <section className="h-fit rounded-3xl border border-border/50 bg-card/40 p-4 sm:p-5">
                  <label
                    htmlFor="image-prompt"
                    className="mb-2 block text-xs font-semibold text-foreground"
                  >
                    چه تصویری بسازیم؟
                  </label>
                  <textarea
                    id="image-prompt"
                    value={imagePrompt}
                    onChange={(event) => setImagePrompt(event.target.value)}
                    rows={5}
                    placeholder="مثلاً: پردهٔ شید مشکی مینیمال در پذیرایی روشن با نور عصر"
                    className="w-full resize-none rounded-2xl border border-border/60 bg-background/60 px-3.5 py-3 text-sm leading-7 text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary/60"
                  />

                  <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {IMAGE_SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setImagePrompt(suggestion)}
                        className="shrink-0 rounded-full border border-border/50 bg-background/40 px-2.5 py-1 text-[10px] text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                      >
                        {suggestion.split(" در ")[0]}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 space-y-3">
                    <label className="block text-[11px] text-muted-foreground">
                      مدل تصویر
                      <Select
                        value={effectiveSelectedImageModel}
                        onValueChange={setSelectedImageModel}
                        disabled={generatingImage}
                      >
                        <SelectTrigger className="mt-1 h-10 w-full rounded-xl text-xs">
                          <SelectValue placeholder="انتخاب خودکار" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">انتخاب خودکار</SelectItem>
                          {availableImageModels.map((model) => (
                            <SelectItem
                              key={model.provider + "::" + model.id}
                              value={model.provider + "::" + model.id}
                            >
                              {model.providerLabel} · {model.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <p className="-mt-1.5 text-[10px] leading-5 text-muted-foreground">
                      {isUnavailablePinnedImageModel
                        ? "مدل قبلی در دسترس نیست؛ اکنون Auto فعال است."
                        : effectiveSelectedImageModel === "auto"
                          ? availableImageModels.length
                            ? `${imageReferences.length ? "Auto (فقط مدل‌های دارای پشتیبانی تصویر مرجع): " : "Auto: "}${availableImageModels
                                .map((model) => model.label)
                                .join(" → ")}`
                            : "هیچ مدل تصویر Free متصل نیست."
                          : `مدل ثابت · ${pinnedImageModel?.label || "مدل انتخابی"}؛ در صورت خطا به مدل دیگری منتقل نمی‌شود.`}
                    </p>

                    <div>
                      <span className="mb-2 block text-[11px] text-muted-foreground">
                        اندازهٔ خروجی
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {IMAGE_SIZES.map((size) => {
                          const Icon = size.icon;
                          const selected =
                            imageWidth === size.width && imageHeight === size.height;
                          return (
                            <button
                              key={`${size.width}x${size.height}`}
                              type="button"
                              onClick={() => {
                                setImageWidth(size.width);
                                setImageHeight(size.height);
                              }}
                              aria-pressed={selected}
                              className={cn(
                                "flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 text-[9px] transition",
                                selected
                                  ? "border-primary/60 bg-primary/10 text-primary"
                                  : "border-border/50 bg-background/40 text-muted-foreground hover:border-primary/30 hover:text-foreground",
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" aria-hidden />
                              {size.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-foreground">
                          تصاویر مرجع
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {imageReferences.length.toLocaleString("fa-IR")} از ۴
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {imageReferences.map((file) => (
                          <div
                            key={file.id}
                            className="group relative aspect-square overflow-hidden rounded-xl border border-border/60"
                          >
                            <PrivateImage
                              url={file.url}
                              alt={file.name}
                              className="h-full w-full"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setImageReferences((current) =>
                                  current.filter((reference) => reference.id !== file.id),
                                )
                              }
                              className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white opacity-100 transition hover:bg-destructive sm:opacity-0 sm:group-hover:opacity-100"
                              aria-label="حذف تصویر مرجع"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </div>
                        ))}
                        {imageReferences.length < 4 ? (
                          <button
                            type="button"
                            onClick={() => referenceInputRef.current?.click()}
                            disabled={uploadingReferences}
                            className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-border/70 bg-background/40 text-muted-foreground transition hover:border-primary/50 hover:text-primary disabled:opacity-50"
                            aria-label="افزودن تصویر مرجع"
                          >
                            {uploadingReferences ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                            ) : (
                              <ImagePlus className="h-4 w-4" aria-hidden />
                            )}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {imageError ? (
                    <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] leading-5 text-destructive">
                      {imageError}
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    className="mt-4 h-11 w-full rounded-xl"
                    onClick={() => void generateImage()}
                    disabled={
                      generatingImage || !imagePrompt.trim() || !availableImageModels.length
                    }
                  >
                    {generatingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden />
                    )}
                    {generatingImage ? "در حال ساخت تصویر…" : "تولید تصویر"}
                  </Button>
                  {!availableImageModels.length ? (
                    <p className="mt-2 text-center text-[10px] text-muted-foreground">
                      هیچ مدل تصویر Free متصل نیست.{" "}
                      <Link
                        href="/admin/model-connections"
                        className="text-primary underline underline-offset-4"
                      >
                        اتصال مدل‌ها
                      </Link>
                    </p>
                  ) : null}
                </section>

                <section className="min-w-0">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-foreground">
                      گالری این گفتگو
                    </h3>
                    <span className="text-[10px] text-muted-foreground">
                      {imageOutputs.length.toLocaleString("fa-IR")} تصویر
                    </span>
                  </div>

                  {imageOutputs.length || generatingImage ? (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                      {generatingImage ? (
                        <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary/[0.04] text-primary">
                          <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                          <span className="text-[10px]">در حال ساخت…</span>
                        </div>
                      ) : null}
                      {imageOutputs.map((file) => (
                        <figure
                          key={file.id}
                          className="group overflow-hidden rounded-2xl border border-border/50 bg-card/40"
                        >
                          <PrivateImage
                            url={file.url}
                            alt={file.prompt || "تصویر تولیدشده"}
                            className="aspect-square w-full"
                          />
                          <figcaption className="space-y-2 p-2.5">
                            <p className="line-clamp-1 text-[10px] text-muted-foreground" title={file.prompt || ""}>
                              {file.prompt || "تصویر بدون توضیح"}
                            </p>
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => selectImageAsReference(file)}
                                className="rounded-lg px-1.5 py-1 text-[10px] text-primary transition hover:bg-primary/10"
                              >
                                استفاده به‌عنوان مرجع
                              </button>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => void downloadWorkspaceFile(file)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                                  aria-label="دریافت تصویر"
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden />
                                </button>
                              </div>
                            </div>
                            {file.provider || file.model ? (
                              <p className="truncate text-[9px] text-muted-foreground/60" dir="ltr">
                                {[file.provider, file.model].filter(Boolean).join(" · ")}
                              </p>
                            ) : null}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-card/20 px-6 py-12 text-center">
                      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                        <ImagePlus className="h-6 w-6" aria-hidden />
                      </span>
                      <h4 className="mt-4 font-display text-sm font-bold text-foreground">
                        هنوز تصویری ساخته نشده
                      </h4>
                      <p className="mt-2 max-w-sm text-[11px] leading-6 text-muted-foreground">
                        یک درخواست بنویس و اولین تصویر را بساز. خروجی‌ها خصوصی می‌مانند و فقط در همین گفتگو دیده می‌شوند.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === "memory" ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
            <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
              <aside className="rounded-3xl border border-border/50 bg-card/40 p-3.5 sm:p-4">
                <div className="flex items-start gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Brain className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-bold text-foreground">
                      حافظهٔ بلندمدت
                    </h2>
                    <p className="mt-0.5 text-[10px] leading-5 text-muted-foreground">
                      اطلاعاتی که برای شخصی‌سازی پاسخ‌ها ذخیره شده‌اند.
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      type="search"
                      value={memorySearch}
                      onChange={(event) => setMemorySearch(event.target.value)}
                      placeholder="جستجو در خاطرات…"
                      aria-label="جستجو در خاطرات"
                      className="w-full rounded-xl border border-border/60 bg-background/60 py-2 pl-3 pr-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/60"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Select
                      value={memoryFilterType || "__all_types__"}
                      onValueChange={(value) =>
                        setMemoryFilterType(value === "__all_types__" ? "" : value)
                      }
                    >
                      <SelectTrigger
                        className="h-9 min-w-0 flex-1 rounded-xl px-2 text-[10px] [&>span]:min-w-0 [&>span]:truncate"
                        aria-label="فیلتر نوع خاطره"
                      >
                        <SelectValue placeholder="همه انواع" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all_types__">همه انواع</SelectItem>
                        {memoryTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={memoryFilterCategory || "__all_categories__"}
                      onValueChange={(value) =>
                        setMemoryFilterCategory(value === "__all_categories__" ? "" : value)
                      }
                    >
                      <SelectTrigger
                        className="h-9 min-w-0 flex-1 rounded-xl px-2 text-[10px] [&>span]:min-w-0 [&>span]:truncate"
                        aria-label="فیلتر دسته‌بندی"
                      >
                        <SelectValue placeholder="همه دسته‌ها" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all_categories__">همه دسته‌ها</SelectItem>
                        {MEMORY_CATEGORIES.map((category) => (
                          <SelectItem key={category.value} value={category.value}>
                            {category.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {showMemoryForm || editingMemory ? (
                  <div className="mt-3 space-y-2.5 rounded-2xl border border-border/50 bg-background/40 p-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-foreground">
                        {editingMemory ? "ویرایش خاطره" : "افزودن خاطره"}
                      </h3>
                      <button
                        type="button"
                        onClick={cancelMemoryForm}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                        aria-label="بستن فرم خاطره"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                    {memoryFormError ? (
                      <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[10px] text-destructive">
                        {memoryFormError}
                      </div>
                    ) : null}
                    <label className="block text-[10px] text-muted-foreground">
                      نوع
                      <Select
                        value={memoryFormData.type}
                        onValueChange={(value) =>
                          setMemoryFormData((previous) => ({
                            ...previous,
                            type: value as AIWorkspaceMemory["type"],
                          }))
                        }
                      >
                        <SelectTrigger className="mt-1 h-9 w-full rounded-lg text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {memoryTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="block text-[10px] text-muted-foreground">
                      دسته‌بندی
                      <Select
                        value={memoryFormData.category || "__none__"}
                        onValueChange={(value) =>
                          setMemoryFormData((previous) => ({
                            ...previous,
                            category: value === "__none__" ? "" : value,
                          }))
                        }
                      >
                        <SelectTrigger className="mt-1 h-9 w-full rounded-lg text-[11px]">
                          <SelectValue placeholder="اختیاری" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">بدون دسته‌بندی</SelectItem>
                          {MEMORY_CATEGORIES.map((category) => (
                            <SelectItem key={category.value} value={category.value}>
                              {category.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="block text-[10px] text-muted-foreground">
                      محتوا
                      <Textarea
                        value={memoryFormData.content}
                        onChange={(event) =>
                          setMemoryFormData((previous) => ({
                            ...previous,
                            content: event.target.value,
                          }))
                        }
                        rows={4}
                        placeholder="مثلاً: کاربر پرده‌های روشن و پارچهٔ لینن را ترجیح می‌دهد."
                        className="mt-1 min-h-20 rounded-lg text-xs leading-6"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-[10px] text-muted-foreground">
                        اطمینان ({Math.round(memoryFormData.confidence * 100)}%)
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={memoryFormData.confidence}
                          onChange={(event) =>
                            setMemoryFormData((previous) => ({
                              ...previous,
                              confidence: Number(event.target.value),
                            }))
                          }
                          className="mt-1 w-full accent-[hsl(var(--primary))]"
                        />
                      </label>
                      <label className="block text-[10px] text-muted-foreground">
                        اهمیت ({memoryFormData.importance}/5)
                        <input
                          type="range"
                          min="1"
                          max="5"
                          step="1"
                          value={memoryFormData.importance}
                          onChange={(event) =>
                            setMemoryFormData((previous) => ({
                              ...previous,
                              importance: Number(event.target.value),
                            }))
                          }
                          className="mt-1 w-full accent-[hsl(var(--primary))]"
                        />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        className="h-9 flex-1 rounded-lg text-[11px]"
                        onClick={editingMemory ? updateMemory : createMemory}
                        disabled={!memoryFormData.content.trim()}
                      >
                        {editingMemory ? "ذخیره" : "افزودن"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 flex-1 rounded-lg text-[11px]"
                        onClick={cancelMemoryForm}
                      >
                        انصراف
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMemoryForm(true)}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 bg-background/40 px-3 py-2 text-[11px] text-muted-foreground transition hover:border-primary/50 hover:text-primary"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    افزودن خاطره دستی
                  </button>
                )}

                {memoryError ? (
                  <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[10px] leading-5 text-destructive">
                    {memoryError}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => setClearMemoriesOpen(true)}
                  disabled={memoryTotal === 0}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] text-destructive transition hover:bg-destructive/15 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  حذف تمام خاطرات ({memoryTotal.toLocaleString("fa-IR")})
                </button>
              </aside>

              <section className="min-w-0 rounded-3xl border border-border/50 bg-card/40">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 p-3.5 sm:p-4">
                  <div>
                    <h2 className="font-display text-sm font-bold text-foreground">
                      خاطرات ذخیره‌شده
                    </h2>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {memoryTotal.toLocaleString("fa-IR")} خاطره · دستیار مرتبط‌ها را خودکار بازیابی می‌کند.
                    </p>
                  </div>
                  {memoryLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
                  ) : null}
                </div>

                <div className="p-3 sm:p-4">
                  {memoryLoading && memories.length === 0 ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <div
                          key={index}
                          className="h-20 animate-pulse rounded-2xl border border-border/40 bg-background/30"
                        />
                      ))}
                    </div>
                  ) : memories.length ? (
                    <div className="space-y-2.5">
                      {memories.map((memory) => {
                        const typeInfo = memoryTypes.find((type) => type.value === memory.type);
                        const Icon = MEMORY_TYPE_ICONS[memory.type] || Sparkles;
                        return (
                          <article
                            key={memory.id}
                            className="group rounded-2xl border border-border/50 bg-background/35 p-3 transition hover:border-primary/30"
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={cn(
                                  "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                                  MEMORY_TYPE_TONES[memory.type] || "bg-secondary text-muted-foreground",
                                )}
                              >
                                <Icon className="h-4 w-4" aria-hidden />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px]">
                                  <span className="font-semibold text-foreground">
                                    {typeInfo?.label || memory.type}
                                  </span>
                                  {memory.category ? (
                                    <span className="rounded-full bg-secondary/60 px-1.5 py-0.5 text-muted-foreground">
                                      {MEMORY_CATEGORIES.find(
                                        (category) => category.value === memory.category,
                                      )?.label || memory.category}
                                    </span>
                                  ) : null}
                                  <span className="text-muted-foreground">
                                    اطمینان {Math.round(memory.confidence * 100).toLocaleString("fa-IR")}%
                                  </span>
                                  <span className="text-muted-foreground">
                                    اهمیت {memory.importance.toLocaleString("fa-IR")}/۵
                                  </span>
                                </div>
                                <p className="mt-1 whitespace-pre-wrap break-words text-[12.5px] leading-6 text-foreground [overflow-wrap:anywhere]">
                                  {memory.content}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-muted-foreground/80">
                                  <span>ایجاد: {formatDate(memory.createdAt)}</span>
                                  {memory.updatedAt !== memory.createdAt ? (
                                    <span>بروز: {formatDate(memory.updatedAt)}</span>
                                  ) : null}
                                  {memory.expiresAt ? (
                                    <span className="text-amber-300">
                                      انقضا: {formatDate(memory.expiresAt)}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => startEditMemory(memory)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                                  aria-label="ویرایش خاطره"
                                >
                                  <Edit2 className="h-3.5 w-3.5" aria-hidden />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMemoryToDelete(memory)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                  aria-label="حذف خاطره"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex min-h-[320px] flex-col items-center justify-center px-6 py-10 text-center">
                      <Brain className="h-12 w-12 text-muted-foreground/25" aria-hidden />
                      <h3 className="mt-4 font-display text-base font-bold text-foreground">
                        هنوز خاطره‌ای ذخیره نشده
                      </h3>
                      <p className="mt-2 max-w-md text-[11px] leading-6 text-muted-foreground">
                        دستیار به‌طور خودکار از گفتگوها یاد می‌گیرد. می‌توانید اطلاعات مهم را هم دستی اضافه کنید.
                      </p>
                    </div>
                  )}

                  {memories.length && memoryTotal > memories.length && !memoryLoading ? (
                    <button
                      type="button"
                      onClick={() => void loadMemories(true)}
                      className="mx-auto mt-3 block w-full max-w-xs rounded-xl border border-border/50 bg-background/40 px-4 py-2 text-[11px] text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
                    >
                      بارگذاری بیشتر ({memories.length.toLocaleString("fa-IR")} از{" "}
                      {memoryTotal.toLocaleString("fa-IR")})
                    </button>
                  ) : null}
                </div>
              </section>
            </div>
          </div>
        ) : null}

        {activeTab === "audio" ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6">
            <div className="mx-auto max-w-2xl space-y-4">
              <section className="rounded-3xl border border-border/50 bg-card/40 p-4 sm:p-6">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <Mic className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      تبدیل گفتار فارسی به متن
                    </h2>
                    <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
                      رونویسی با Whisper روی Cloudflare Workers AI؛ فایل پس از پایان درخواست از حافظه آزاد می‌شود.
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-3 py-2 text-[10px] leading-5 text-muted-foreground">
                  این قابلیت پیش‌فرض خاموش است. برای فعال‌سازی، در backend مقدار{" "}
                  <code dir="ltr" className="rounded bg-secondary px-1 font-mono text-[9px] text-foreground">
                    AI_ENABLE_CLOUDFLARE=true
                  </code>{" "}
                  و{" "}
                  <code dir="ltr" className="rounded bg-secondary px-1 font-mono text-[9px] text-foreground">
                    AI_ENABLE_WORKERS_AI_TRANSCRIPTION=true
                  </code>{" "}
                  را تنظیم کنید. سقف: ۱۰ دقیقه، ۱۲ مگابایت و ۵ درخواست در روز.
                </div>

                <label
                  htmlFor="workers-ai-audio"
                  className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/70 bg-background/40 px-4 py-8 text-center transition hover:border-primary/50"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">
                    <Mic className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {audioFile ? audioFile.name : "یک فایل صوتی انتخاب کنید"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    MP3، WAV، M4A، OGG یا WebM · حداکثر ۱۲ مگابایت
                  </span>
                  <input
                    id="workers-ai-audio"
                    type="file"
                    accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/webm,audio/ogg,audio/mp4,audio/m4a,audio/x-m4a,audio/flac,audio/aac"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      setAudioError(
                        file && file.size > MAX_WORKSPACE_FILE_SIZE
                          ? "حجم فایل صوتی نباید بیشتر از ۱۲ مگابایت باشد."
                          : null,
                      );
                      setAudioTranscript("");
                      setAudioDuration(null);
                      setAudioCopied(false);
                      setAudioFile(file);
                    }}
                  />
                </label>

                {audioFile ? (
                  <p className="mt-2 text-center text-[10px] text-muted-foreground">
                    {audioFile.name} · {(audioFile.size / (1024 * 1024)).toFixed(2)} مگابایت
                  </p>
                ) : null}

                {audioError ? (
                  <div
                    role="alert"
                    className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] leading-5 text-destructive"
                  >
                    {audioError}
                  </div>
                ) : null}

                <Button
                  type="button"
                  className="mt-4 h-11 w-full rounded-xl"
                  onClick={() => void transcribeAudio()}
                  disabled={!audioFile || transcribingAudio || audioFile.size > MAX_WORKSPACE_FILE_SIZE}
                >
                  {transcribingAudio ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden />
                  )}
                  {transcribingAudio ? "در حال رونویسی…" : "تبدیل به متن"}
                </Button>
              </section>

              {audioTranscript ? (
                <section className="rounded-3xl border border-border/50 bg-card/40 p-4 sm:p-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-foreground">
                      متن تشخیص‌داده‌شده
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {audioDuration ? (
                        <span className="text-[10px] text-muted-foreground" dir="ltr">
                          {Math.floor(audioDuration / 60)}:
                          {String(audioDuration % 60).padStart(2, "0")}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={copyTranscript}
                        className="flex h-8 items-center gap-1 rounded-lg border border-border/50 px-2 text-[10px] text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                      >
                        {audioCopied ? (
                          <Check className="h-3 w-3 text-emerald-400" aria-hidden />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden />
                        )}
                        {audioCopied ? "کپی شد" : "کپی"}
                      </button>
                      <button
                        type="button"
                        onClick={downloadTranscript}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/50 text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                        aria-label="دریافت متن"
                      >
                        <Download className="h-3 w-3" aria-hidden />
                      </button>
                    </div>
                  </div>
                  <textarea
                    readOnly
                    value={audioTranscript}
                    rows={9}
                    aria-label="متن رونویسی‌شده"
                    className="w-full resize-y rounded-xl border border-border/60 bg-background/50 px-3.5 py-3 text-[13px] leading-7 text-foreground outline-none"
                    style={{ direction: "rtl", textAlign: "right" }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-3 h-10 w-full rounded-xl"
                    onClick={() => {
                      setInput(audioTranscript);
                      setActiveTab("chat");
                      if (typeof window !== "undefined" && window.innerWidth >= 768) {
                        window.requestAnimationFrame(() => textareaRef.current?.focus());
                      }
                    }}
                  >
                    <FileText className="h-4 w-4" aria-hidden />
                    افزودن متن به گفتگو
                  </Button>
                </section>
              ) : (
                <div className="flex min-h-[180px] flex-col items-center justify-center rounded-3xl border border-dashed border-border/50 bg-card/20 px-6 py-8 text-center">
                  <FileText className="h-8 w-8 text-muted-foreground/30" aria-hidden />
                  <p className="mt-3 text-[11px] leading-6 text-muted-foreground">
                    متن رونویسی‌شده اینجا نمایش داده می‌شود.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent
          className="fixed inset-y-0 right-0 z-50 flex w-[min(90vw,330px)] flex-col border-l border-border/60 bg-background p-0 shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right xl:hidden"
          overlayClassName="xl:hidden"
        >
          <SheetTitle className="sr-only">تاریخچه و ابزارهای هوش مصنوعی</SheetTitle>
          <SheetDescription className="sr-only">
            گفتگوها، استودیوی تصویر، حافظه و گفتار به متن
          </SheetDescription>
          <WorkspaceSidebar
            tab={activeTab}
            onTabChange={(tab) => {
              setActiveTab(tab);
              setMobileSidebarOpen(false);
            }}
            conversations={conversations}
            activeConversationId={conversationId}
            onSelectConversation={(id) => void openConversation(id)}
            onDeleteConversation={(id) => {
              const target = conversations.find((conversation) => conversation.id === id);
              if (target) setConversationToDelete(target);
            }}
            onNewChat={startNewChat}
            usage={usage}
            configuredProviderCount={configuredProviders.length}
            onClose={() => setMobileSidebarOpen(false)}
            idPrefix="mobile"
          />
        </SheetContent>
      </Sheet>

      <ConfirmationDialog
        open={Boolean(conversationToDelete)}
        onOpenChange={(open) => {
          if (!open) setConversationToDelete(null);
        }}
        title="حذف گفتگو"
        description={
          conversationToDelete
            ? `گفتگوی «${conversationToDelete.title}» و فایل‌های خصوصی آن حذف می‌شوند. این عمل قابل بازگشت نیست.`
            : ""
        }
        confirmLabel="حذف گفتگو"
        cancelLabel="انصراف"
        variant="destructive"
        onConfirm={async () => {
          if (conversationToDelete) {
            await removeConversation(conversationToDelete.id);
            setConversationToDelete(null);
          }
        }}
        onCancel={() => setConversationToDelete(null)}
      />

      <ConfirmationDialog
        open={Boolean(memoryToDelete)}
        onOpenChange={(open) => {
          if (!open) setMemoryToDelete(null);
        }}
        title="حذف خاطره"
        description={memoryToDelete ? memoryToDelete.content : ""}
        confirmLabel="حذف خاطره"
        cancelLabel="انصراف"
        variant="destructive"
        onConfirm={async () => {
          if (memoryToDelete) {
            await deleteMemory(memoryToDelete.id);
            setMemoryToDelete(null);
          }
        }}
        onCancel={() => setMemoryToDelete(null)}
      />

      <ConfirmationDialog
        open={clearMemoriesOpen}
        onOpenChange={setClearMemoriesOpen}
        title="حذف تمام خاطرات"
        description="تمام خاطرات ذخیره‌شدهٔ کاربر حذف می‌شوند. این عمل قابل بازگشت نیست."
        confirmLabel="حذف همه"
        cancelLabel="انصراف"
        variant="destructive"
        onConfirm={clearAllMemories}
      />
    </div>
  );
}
