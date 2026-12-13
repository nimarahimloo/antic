"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Brain,
  CircleCheck,
  ImagePlus,
  KeyRound,
  MessageSquarePlus,
  Mic,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AIWorkspaceConversation,
  AIWorkspaceUsage,
} from "@/types/ai-workspace";
import type { WorkspaceTab } from "./types";

type WorkspaceSidebarProps = {
  tab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  conversations: AIWorkspaceConversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onNewChat: () => void;
  usage: AIWorkspaceUsage | null;
  configuredProviderCount: number;
  /** Present only for the mobile drawer. */
  onClose?: () => void;
  idPrefix: string;
};

const TOOLS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof MessageSquarePlus;
}> = [
  { id: "chat", label: "گفتگو", icon: MessageSquarePlus },
  { id: "images", label: "استودیوی تصویر", icon: ImagePlus },
  { id: "memory", label: "حافظه", icon: Brain },
  { id: "audio", label: "گفتار به متن", icon: Mic },
];

const DAY_MS = 86_400_000;

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function relativeTime(value?: string) {
  if (!value) return "";
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return "";
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return "همین حالا";
  if (diff < 3_600_000) {
    return `${Math.floor(diff / 60_000).toLocaleString("fa-IR")} دقیقه پیش`;
  }
  if (diff < DAY_MS) {
    return `${Math.floor(diff / 3_600_000).toLocaleString("fa-IR")} ساعت پیش`;
  }
  if (diff < 7 * DAY_MS) {
    return `${Math.floor(diff / DAY_MS).toLocaleString("fa-IR")} روز پیش`;
  }
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function groupConversations(conversations: AIWorkspaceConversation[]) {
  const today = startOfDay(new Date());
  const groups: Array<{ label: string; items: AIWorkspaceConversation[] }> = [
    { label: "امروز", items: [] },
    { label: "دیروز", items: [] },
    { label: "۷ روز گذشته", items: [] },
    { label: "پیش‌تر", items: [] },
  ];

  for (const conversation of conversations) {
    const timestamp = new Date(
      conversation.updatedAt || conversation.createdAt || 0,
    ).getTime();
    if (Number.isNaN(timestamp) || timestamp >= today) {
      groups[0].items.push(conversation);
    } else if (timestamp >= today - DAY_MS) {
      groups[1].items.push(conversation);
    } else if (timestamp >= today - 7 * DAY_MS) {
      groups[2].items.push(conversation);
    } else {
      groups[3].items.push(conversation);
    }
  }

  return groups.filter((group) => group.items.length > 0);
}

function UsageMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium text-foreground/85">
          {used.toLocaleString("fa-IR")}
          <span className="text-muted-foreground"> / {limit.toLocaleString("fa-IR")}</span>
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-secondary/80"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function WorkspaceSidebar({
  tab,
  onTabChange,
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
  usage,
  configuredProviderCount,
  onClose,
  idPrefix,
}: WorkspaceSidebarProps) {
  const queryId = `${idPrefix}-conversation-search`;
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase("fa");
  const filtered = needle
    ? conversations.filter((conversation) =>
        conversation.title.toLocaleLowerCase("fa").includes(needle),
      )
    : conversations;
  const groups = groupConversations(filtered);

  return (
    <div className="flex h-full min-h-0 flex-col bg-card/20" dir="rtl">
      <div className="flex shrink-0 items-center gap-2.5 px-3 pb-2 pt-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[hsl(var(--gold-light))] via-[hsl(var(--gold))] to-[hsl(var(--gold-dark))] text-[hsl(var(--primary-foreground))] shadow-[0_8px_24px_-12px_hsl(var(--gold)/0.8)]">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-black text-foreground">
            پرده AI
          </p>
          <p className="truncate text-[10px] text-muted-foreground">
            فضای کاری هوش مصنوعی
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            aria-label="بستن تاریخچه"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      <div className="shrink-0 px-3 pb-3">
        <button
          type="button"
          onClick={onNewChat}
          className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-[0_10px_30px_-16px_hsl(var(--primary)/0.9)] transition hover:bg-primary/90 active:scale-[0.99]"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden />
          گفتگوی جدید
        </button>
      </div>

      <nav className="shrink-0 space-y-0.5 px-2" aria-label="ابزارهای هوش مصنوعی">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const active = tab === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onTabChange(tool.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-right text-xs transition-colors",
                active
                  ? "bg-primary/10 font-semibold text-primary"
                  : "text-foreground/80 hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{tool.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-3 shrink-0 px-3">
        <label htmlFor={queryId} className="sr-only">
          جستجو در گفتگوها
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id={queryId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جستجو در گفتگوها…"
            className="h-9 w-full rounded-xl border border-border/60 bg-background/50 py-1.5 pl-2.5 pr-8 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/60"
          />
        </div>
      </div>

      <div className="mt-2 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-2">
        {groups.length ? (
          groups.map((group) => (
            <div key={group.label} className="mt-2 first:mt-0">
              <p className="px-2 pb-1 text-[10px] font-bold tracking-wide text-muted-foreground/80">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((conversation) => {
                  const active = conversation.id === activeConversationId;
                  return (
                    <li key={conversation.id}>
                      <div
                        className={cn(
                          "group flex items-center rounded-lg transition-colors",
                          active
                            ? "bg-primary/10"
                            : "hover:bg-secondary/40 focus-within:bg-secondary/40",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectConversation(conversation.id)}
                          aria-current={active ? "true" : undefined}
                          className="min-w-0 flex-1 px-2.5 py-2 text-right"
                        >
                          <span
                            className={cn(
                              "block truncate text-[12.5px] leading-5",
                              active
                                ? "font-semibold text-primary"
                                : "text-foreground/90",
                            )}
                          >
                            {conversation.title || "گفتگوی بدون عنوان"}
                          </span>
                          <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                            {(conversation.messageCount || 0).toLocaleString("fa-IR")} پیام
                            {conversation.updatedAt
                              ? ` · ${relativeTime(conversation.updatedAt)}`
                              : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteConversation(conversation.id)}
                          className="mr-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-100 transition hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 sm:focus-visible:opacity-100"
                          aria-label={`حذف «${conversation.title || "گفتگوی بدون عنوان"}»`}
                          title="حذف گفتگو"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-border/60 px-3 py-7 text-center">
            <MessageSquarePlus
              className="mx-auto h-5 w-5 text-muted-foreground/60"
              aria-hidden
            />
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              {needle
                ? "گفتگویی با این عنوان پیدا نشد."
                : "هنوز گفتگویی ندارید. اولین پیام، آن را می‌سازد."}
            </p>
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-2.5 border-t border-border/50 p-3">
        {usage ? (
          <div className="space-y-2.5 rounded-2xl border border-border/50 bg-background/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-foreground">
                سهمیهٔ امروز
              </span>
              <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
                Free
              </span>
            </div>
            <UsageMeter
              label="گفتگو"
              used={usage.used.chatRequests}
              limit={usage.limits.chatRequests}
            />
            <UsageMeter
              label="تصویر"
              used={usage.used.imageRequests}
              limit={usage.limits.imageCount}
            />
            <p className="text-[10px] text-muted-foreground">
              {usage.used.totalTokens.toLocaleString("fa-IR")} توکن مصرف‌شده
            </p>
          </div>
        ) : null}

        <Link
          href="/admin/model-connections"
          onClick={onClose}
          className="flex min-h-9 items-center gap-2 rounded-xl border border-border/50 px-2.5 py-1.5 text-[11px] text-muted-foreground transition hover:border-primary/40 hover:text-primary"
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden />
          اتصال مدل‌ها و کلیدها
        </Link>

        <p className="flex items-start gap-1.5 px-0.5 text-[10px] leading-5 text-muted-foreground/80">
          <CircleCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" aria-hidden />
          {configuredProviderCount > 0
            ? `${configuredProviderCount.toLocaleString("fa-IR")} ارائه‌دهندهٔ Free متصل است؛ بدون بازگشت به مدل پولی.`
            : "هنوز ارائه‌دهنده‌ای متصل نیست. برای شروع یک کلید Free اضافه کنید."}
        </p>
      </div>
    </div>
  );
}
