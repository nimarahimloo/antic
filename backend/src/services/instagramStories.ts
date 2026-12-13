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
 * - INSTAGRAM_GRAPH_VERSION optional, defaults to v27.0
 *
 * Without configuration the sync is a logged no-op and the site keeps
 * showing manually managed stories (source = "manual") only.
 *
 * Media files are localized: the bytes behind media_url/thumbnail_url are
 * downloaded verbatim (no recompression, so quality is exactly the CDN
 * original) into uploads/stories/instagram/ and the database stores the
 * local /uploads path. Already-downloaded files are reused across hourly
 * syncs, and any download failure falls back to the remote CDN URL so the
 * feed never breaks because of one bad file.
 */
import fs from "fs";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { prisma } from "../lib/prisma.js";
import { uploadsRoot } from "../lib/uploadPaths.js";

const SYNC_INTERVAL_MS = 60 * 60 * 1000;
const INITIAL_DELAY_MS = 15_000;
const FETCH_TIMEOUT_MS = 20_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;
const MAX_DOWNLOAD_BYTES = 200 * 1024 * 1024;
const STORY_TTL_MS = 24 * 60 * 60 * 1000;
const PROFILE_ID = 1;

export interface InstagramSyncResult {
  configured: boolean;
  fetched: number;
  upserted: number;
  expired: number;
  /** Stories whose media bytes were downloaded to local disk this sync. */
  localized?: number;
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
  return process.env.INSTAGRAM_GRAPH_VERSION?.trim() || "v27.0";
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

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

/** File extension for a downloaded Instagram media file. */
export function instagramExtensionFor(
  contentType: string | null | undefined,
  mediaType: string,
): string {
  if (mediaType === "VIDEO") return ".mp4";
  const ct = (contentType || "").split(";")[0].trim().toLowerCase();
  return IMAGE_EXTENSIONS[ct] || ".jpg";
}

/** Filesystem-safe base name derived from an Instagram media id. */
export function instagramFileBase(externalId: string): string {
  return String(externalId || "media").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function existingLocalFile(dir: string, base: string): string | null {
  for (const ext of [".mp4", ".jpg", ".png", ".webp", ".gif"]) {
    const candidate = path.join(dir, `${base}${ext}`);
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 1000) return candidate;
    } catch {
      // keep searching
    }
  }
  return null;
}

/**
 * Download one Instagram media file verbatim into `dir` (no recompression —
 * quality stays exactly at the CDN original). Returns the local file path,
 * the previously downloaded file when one already exists, or null when the
 * download failed (callers then keep the remote URL).
 */
export async function downloadInstagramFile(opts: {
  url: string;
  dir: string;
  base: string;
  mediaType: string;
  force?: boolean;
}): Promise<string | null> {
  const existing = existingLocalFile(opts.dir, opts.base);
  if (existing && !opts.force) return existing;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  const tmpPath = path.join(opts.dir, `.${opts.base}.tmp-${process.pid}`);
  try {
    const res = await fetch(opts.url, { signal: controller.signal });
    if (!res.ok || !res.body) throw new Error(`download responded ${res.status}`);
    const ext = instagramExtensionFor(res.headers.get("content-type"), opts.mediaType);
    const dest = path.join(opts.dir, `${opts.base}${ext}`);
    fs.mkdirSync(opts.dir, { recursive: true });
    let bytes = 0;
    const counter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > MAX_DOWNLOAD_BYTES) {
          callback(new Error("download exceeds size limit"));
          return;
        }
        callback(null, chunk);
      },
    });
    await pipeline(
      Readable.fromWeb(res.body as never),
      counter,
      fs.createWriteStream(tmpPath),
    );
    if (bytes < 1000) throw new Error("downloaded file too small");
    fs.renameSync(tmpPath, dest);
    return dest;
  } catch (error) {
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      // best-effort cleanup
    }
    console.warn(
      `[instagram-stories] localize failed for ${opts.base}:`,
      error instanceof Error ? error.message : String(error),
    );
    return existing;
  } finally {
    clearTimeout(timer);
  }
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
      const localDir = path.join(uploadsRoot(), "stories", "instagram");
      fs.mkdirSync(localDir, { recursive: true });
      let localized = 0;

      // Avatar is tiny and changes rarely; still keep a local copy so the
      // rail does not depend on the CDN URL staying valid.
      let avatarUrl = profile.profile_picture_url || null;
      if (profile.profile_picture_url) {
        const localAvatar = await downloadInstagramFile({
          url: profile.profile_picture_url,
          dir: localDir,
          base: "avatar",
          mediaType: "IMAGE",
          force: true,
        });
        if (localAvatar) avatarUrl = `/uploads/stories/instagram/${path.basename(localAvatar)}`;
      }

      for (const story of items) {
        const publishedAt = story.timestamp ? new Date(story.timestamp) : now;
        const expiresAt = new Date(publishedAt.getTime() + STORY_TTL_MS);
        externalIds.push(story.id);
        const mediaType = story.media_type === "VIDEO" ? "VIDEO" : "IMAGE";
        const base = instagramFileBase(story.id);

        let mediaUrl = story.media_url as string;
        let thumbnailUrl: string | null = story.thumbnail_url || story.media_url || null;

        const localMedia = await downloadInstagramFile({
          url: story.media_url as string,
          dir: localDir,
          base,
          mediaType,
        });
        if (localMedia) {
          mediaUrl = `/uploads/stories/instagram/${path.basename(localMedia)}`;
          localized++;
        }
        if (mediaType === "IMAGE") {
          thumbnailUrl = mediaUrl;
        } else if (story.thumbnail_url) {
          const localThumb = await downloadInstagramFile({
            url: story.thumbnail_url,
            dir: localDir,
            base: `${base}-poster`,
            mediaType: "IMAGE",
          });
          if (localThumb) {
            thumbnailUrl = `/uploads/stories/instagram/${path.basename(localThumb)}`;
          }
        }

        const data = {
          source: "instagram",
          mediaType,
          mediaUrl,
          thumbnailUrl,
          permalink: story.permalink || null,
          caption: story.caption || null,
          username: displayUsername,
          avatarUrl,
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

      await saveInstagramProfile(
        avatarUrl ? { ...profile, profile_picture_url: avatarUrl } : profile,
        displayUsername,
        now,
      );

      const result: InstagramSyncResult = {
        configured: true,
        fetched: items.length,
        upserted: items.length,
        expired: stale.count,
        localized,
        username: displayUsername || undefined,
        ...(typeof profile.followers_count === "number" ? { followersCount: profile.followers_count } : {}),
        ...(typeof profile.media_count === "number" ? { mediaCount: profile.media_count } : {}),
      };
      console.log(
        `[instagram-stories] synced ${result.upserted} stories (${result.localized} localized, ${result.expired} expired)` +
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
