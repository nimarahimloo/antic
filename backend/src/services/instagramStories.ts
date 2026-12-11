/**
 * Instagram stories + profile sync.
 *
 * Every hour the backend asks the Instagram Graph API for the currently
 * active stories of the brand account and mirrors them into the `Story`
 * table, so the public site can render them exactly like Instagram. The
 * account profile (username, name, biography, avatar, followers count and
 * media count) is refreshed at the same time into the `InstagramProfile`
 * table and exposed through the public stories feed.
 *
 * Required server environment (all values stay server-side):
 * - INSTAGRAM_USER_ID    numeric id of the Instagram Business/Creator account
 *   (not the @username; obtain it through the Graph API "me/accounts" flow)
 * - INSTAGRAM_ACCESS_TOKEN  long-lived Graph API token with
 *   instagram_basic + instagram_manage_insights (or pages_read_engagement)
 * - INSTAGRAM_USERNAME   optional display fallback for the @username
 *   (e.g. "pardeh_aantik") when the profile request lacks permission
 * - INSTAGRAM_GRAPH_VERSION optional, defaults to v21.0
 *
 * Without configuration the sync is a logged no-op and the site keeps
 * showing manually managed stories (source = "manual") only.
 */
import { prisma } from "../lib/prisma.js";

const SYNC_INTERVAL_MS = 60 * 60 * 1000;
const INITIAL_DELAY_MS = 15_000;
const FETCH_TIMEOUT_MS = 20_000;
const STORY_TTL_MS = 24 * 60 * 60 * 1000;
const PROFILE_ID = 1;

export interface InstagramSyncResult {
  configured: boolean;
  fetched: number;
  upserted: number;
  expired: number;
  username?: string;
  followersCount?: number;
  mediaCount?: number;
  error?: string;
}

interface GraphStory {
  id: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  caption?: string;
  timestamp?: string;
}

interface GraphProfile {
  username?: string;
  name?: string;
  biography?: string;
  profile_picture_url?: string;
  followers_count?: number;
  media_count?: number;
}

function graphVersion(): string {
  return process.env.INSTAGRAM_GRAPH_VERSION?.trim() || "v21.0";
}

function accessToken(): string {
  return process.env.INSTAGRAM_ACCESS_TOKEN?.trim() || "";
}

function userId(): string {
  return (
    process.env.INSTAGRAM_USER_ID?.trim() ||
    process.env.INSTAGRAM_IG_USER_ID?.trim() ||
    ""
  );
}

function usernameFallback(): string {
  return process.env.INSTAGRAM_USERNAME?.trim() || "";
}

export function isInstagramStoriesConfigured(): boolean {
  return Boolean(accessToken() && userId());
}

async function graphGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`https://graph.facebook.com/${graphVersion()}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set("access_token", accessToken());

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    const payload = (await res.json().catch(() => null)) as
      | (T & { error?: { message?: string; type?: string; code?: number } })
      | null;
    if (!res.ok || !payload || payload.error) {
      const message = payload?.error?.message || `Instagram Graph API responded ${res.status}`;
      throw new Error(message);
    }
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch the full account profile. followers_count / media_count need extra
 * permissions on some apps, so fall back to the core fields (username +
 * avatar) when the extended request is rejected.
 */
async function fetchInstagramProfile(id: string): Promise<GraphProfile> {
  try {
    return await graphGet<GraphProfile>(id, {
      fields: "username,name,biography,profile_picture_url,followers_count,media_count",
    });
  } catch {
    return graphGet<GraphProfile>(id, {
      fields: "username,profile_picture_url",
    }).catch(() => ({} as GraphProfile));
  }
}

/** Cache the latest fetched profile (best-effort; never fails the sync). */
async function saveInstagramProfile(
  profile: GraphProfile,
  displayUsername: string | null,
  now: Date,
): Promise<void> {
  try {
    await prisma.instagramProfile.upsert({
      where: { id: PROFILE_ID },
      create: {
        id: PROFILE_ID,
        username: displayUsername,
        name: profile.name || null,
        biography: profile.biography || null,
        avatarUrl: profile.profile_picture_url || null,
        followersCount: typeof profile.followers_count === "number" ? profile.followers_count : null,
        mediaCount: typeof profile.media_count === "number" ? profile.media_count : null,
        syncedAt: now,
      },
      update: {
        ...(displayUsername ? { username: displayUsername } : {}),
        ...(profile.name ? { name: profile.name } : {}),
        ...(profile.biography ? { biography: profile.biography } : {}),
        ...(profile.profile_picture_url ? { avatarUrl: profile.profile_picture_url } : {}),
        ...(typeof profile.followers_count === "number" ? { followersCount: profile.followers_count } : {}),
        ...(typeof profile.media_count === "number" ? { mediaCount: profile.media_count } : {}),
        syncedAt: now,
      },
    });
  } catch (error) {
    console.warn(
      "[instagram-stories] profile save failed:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

let inFlight: Promise<InstagramSyncResult> | null = null;

/** Fetch active stories from Instagram and mirror them into the database. */
export function syncInstagramStories(): Promise<InstagramSyncResult> {
  if (inFlight) return inFlight;
  inFlight = (async (): Promise<InstagramSyncResult> => {
    if (!isInstagramStoriesConfigured()) {
      return { configured: false, fetched: 0, upserted: 0, expired: 0 };
    }
    try {
      const id = userId();
      const [storiesPayload, profile] = await Promise.all([
        graphGet<{ data?: GraphStory[] }>(`${id}/stories`, {
          fields: "id,media_type,media_url,thumbnail_url,permalink,caption,timestamp",
        }),
        fetchInstagramProfile(id),
      ]);
      const displayUsername = profile.username || usernameFallback() || null;

      const items = (storiesPayload.data || []).filter((s) => s.id && s.media_url);
      const now = new Date();
      const externalIds: string[] = [];

      for (const story of items) {
        const publishedAt = story.timestamp ? new Date(story.timestamp) : now;
        const expiresAt = new Date(publishedAt.getTime() + STORY_TTL_MS);
        externalIds.push(story.id);
        const data = {
          source: "instagram",
          mediaType: story.media_type === "VIDEO" ? "VIDEO" : "IMAGE",
          mediaUrl: story.media_url as string,
          thumbnailUrl: story.thumbnail_url || story.media_url || null,
          permalink: story.permalink || null,
          caption: story.caption || null,
          username: displayUsername,
          avatarUrl: profile.profile_picture_url || null,
          publishedAt,
          expiresAt,
          syncedAt: now,
        };
        await prisma.story.upsert({
          where: { externalId: story.id },
          create: { externalId: story.id, ...data },
          update: data,
        });
      }

      // Instagram only returns still-active stories; anything synced before
      // that is no longer returned has expired (24h lifetime).
      const stale = await prisma.story.updateMany({
        where: {
          source: "instagram",
          ...(externalIds.length ? { externalId: { notIn: externalIds } } : {}),
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        data: { expiresAt: now },
      });

      await saveInstagramProfile(profile, displayUsername, now);

      const result: InstagramSyncResult = {
        configured: true,
        fetched: items.length,
        upserted: items.length,
        expired: stale.count,
        username: displayUsername || undefined,
        ...(typeof profile.followers_count === "number" ? { followersCount: profile.followers_count } : {}),
        ...(typeof profile.media_count === "number" ? { mediaCount: profile.media_count } : {}),
      };
      console.log(
        `[instagram-stories] synced ${result.upserted} stories (${result.expired} expired)` +
          (displayUsername ? ` for @${displayUsername}` : ""),
      );
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn("[instagram-stories] sync failed:", message);
      return { configured: true, fetched: 0, upserted: 0, expired: 0, error: message };
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

let schedulerStarted = false;

/** Start the hourly Instagram stories sync (no-op when not configured). */
export function startInstagramStoriesScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  if (!isInstagramStoriesConfigured()) {
    console.log(
      "[instagram-stories] INSTAGRAM_USER_ID / INSTAGRAM_ACCESS_TOKEN not set — hourly sync disabled (manual stories still work).",
    );
    return;
  }

  const initial = setTimeout(() => {
    void syncInstagramStories();
  }, INITIAL_DELAY_MS);
  initial.unref?.();

  const timer = setInterval(() => {
    void syncInstagramStories();
  }, SYNC_INTERVAL_MS);
  timer.unref?.();
  console.log("[instagram-stories] hourly sync scheduled");
}
