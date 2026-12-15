/**
 * Public Instagram-style stories: shared types, time formatting and
 * seen/liked persistence. Data comes from GET /api/stories, which the
 * backend keeps in sync with the brand Instagram account every hour.
 */

/**
 * Temporary kill switch for every public stories surface (homepage rail and
 * the under-header bar). Backend routes and the hourly Instagram sync stay
 * untouched, so story data is preserved; set NEXT_PUBLIC_STORIES_ENABLED=true
 * and redeploy to bring the UI back.
 */
export const STORIES_ENABLED = process.env.NEXT_PUBLIC_STORIES_ENABLED === "true";

export interface StoryItem {
  id: string;
  source: string;
  externalId?: string | null;
  mediaType: string;
  mediaUrl: string;
  thumbnailUrl?: string | null;
  permalink?: string | null;
  caption?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  publishedAt?: string | null;
  expiresAt?: string | null;
  /** Instagram highlight grouping: items sharing a groupId render as one
   * ring with the highlight cover (groupCoverUrl) and title (groupTitle). */
  groupId?: string | null;
  groupTitle?: string | null;
  groupCoverUrl?: string | null;
  groupOrder?: number;
  itemOrder?: number;
}

export interface StoriesResponse {
  stories: StoryItem[];
  username?: string | null;
  avatarUrl?: string | null;
}

const faFormatter = new Intl.NumberFormat("fa-IR");

/** Short Persian relative time, Instagram-style ("۳ ساعت"، "الان"). */
export function storyTimeFa(iso?: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "الان";
  if (minutes < 60) return `${faFormatter.format(minutes)} دقیقه`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${faFormatter.format(hours)} ساعت`;
  return `${faFormatter.format(Math.floor(hours / 24))} روز`;
}

const SEEN_KEY = "antic:seen-stories";
const LIKED_KEY = "antic:liked-stories";

export function loadStoryIds(key: "seen" | "liked"): string[] {
  try {
    const raw = window.localStorage.getItem(key === "seen" ? SEEN_KEY : LIKED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function saveStoryIds(key: "seen" | "liked", ids: string[]): void {
  try {
    window.localStorage.setItem(key === "seen" ? SEEN_KEY : LIKED_KEY, JSON.stringify(ids));
  } catch {
    // Storage can be unavailable (private mode); seen/liked are best-effort.
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";

/** Client-side fetch of the public stories feed. No-op while stories UI is disabled. */
export async function fetchStories(signal?: AbortSignal): Promise<StoriesResponse> {
  if (!STORIES_ENABLED) return { stories: [], username: null, avatarUrl: null };
  const res = await fetch(`${API_BASE}/stories`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`stories failed: ${res.status}`);
  const data = (await res.json()) as StoriesResponse;
  return {
    stories: Array.isArray(data.stories) ? data.stories : [],
    username: data.username ?? null,
    avatarUrl: data.avatarUrl ?? null,
  };
}
