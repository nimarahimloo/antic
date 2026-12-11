import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, sendError } from "../lib/errors.js";
import { requireAdmin } from "../middleware/auth.js";
import { storiesRateLimiter } from "../lib/rateLimit.js";
import {
  isInstagramStoriesConfigured,
  syncInstagramStories,
} from "../services/instagramStories.js";

const router = Router();

const storySelect = {
  id: true,
  source: true,
  externalId: true,
  mediaType: true,
  mediaUrl: true,
  thumbnailUrl: true,
  permalink: true,
  caption: true,
  username: true,
  avatarUrl: true,
  publishedAt: true,
  expiresAt: true,
  groupId: true,
  groupTitle: true,
  groupCoverUrl: true,
  groupOrder: true,
  itemOrder: true,
} as const;

/**
 * Public stories feed for the site rail/viewer.
 * Only non-expired stories are returned, oldest first (Instagram order).
 */
router.get("/", storiesRateLimiter, async (_req, res) => {
  try {
    const now = new Date();
    const [stories, profile] = await Promise.all([
      prisma.story.findMany({
        where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        orderBy: [
          { groupOrder: "asc" },
          { itemOrder: "asc" },
          { publishedAt: "asc" },
          { createdAt: "asc" },
        ],
        select: storySelect,
      }),
      // Cached page info refreshed hourly by the Instagram sync (best-effort:
      // deployments without the profile table simply omit it).
      prisma.instagramProfile.findUnique({ where: { id: 1 } }).catch(() => null),
    ]);
    res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
    res.json({
      stories,
      profile: profile
        ? {
            username: profile.username,
            name: profile.name,
            biography: profile.biography,
            avatarUrl: profile.avatarUrl,
            followersCount: profile.followersCount,
            mediaCount: profile.mediaCount,
            syncedAt: profile.syncedAt,
          }
        : null,
      username: profile?.username || stories.find((s) => s.username)?.username || null,
      avatarUrl: profile?.avatarUrl || stories.find((s) => s.avatarUrl)?.avatarUrl || null,
      instagramConfigured: isInstagramStoriesConfigured(),
    });
  } catch (error) {
    sendError(res, error);
  }
});

const manualStorySchema = z.object({
  mediaType: z.enum(["IMAGE", "VIDEO"]).default("IMAGE"),
  mediaUrl: z.string().min(1).max(2048),
  thumbnailUrl: z.string().max(2048).optional(),
  permalink: z.string().max(2048).optional(),
  caption: z.string().max(2000).optional(),
  username: z.string().max(60).optional(),
  avatarUrl: z.string().max(2048).optional(),
  /** Hours from now until the story expires; omit for no expiry. */
  expiresInHours: z.number().int().min(1).max(24 * 30).optional(),
});

/** Admin-only: create a manually managed story (never touched by IG sync). */
router.post("/manual", requireAdmin, async (req, res) => {
  try {
    const body = manualStorySchema.parse(req.body || {});
    const now = new Date();
    const story = await prisma.story.create({
      data: {
        source: "manual",
        mediaType: body.mediaType,
        mediaUrl: body.mediaUrl,
        thumbnailUrl: body.thumbnailUrl || (body.mediaType === "IMAGE" ? body.mediaUrl : null),
        permalink: body.permalink || null,
        caption: body.caption || null,
        username: body.username || null,
        avatarUrl: body.avatarUrl || null,
        publishedAt: now,
        expiresAt: body.expiresInHours ? new Date(now.getTime() + body.expiresInHours * 3_600_000) : null,
        syncedAt: now,
      },
      select: storySelect,
    });
    res.status(201).json({ story });
  } catch (error) {
    sendError(res, error instanceof z.ZodError ? new HttpError(400, error.message) : error);
  }
});

/** Admin-only: run an Instagram sync right now instead of waiting for the hour. */
router.post("/sync", requireAdmin, async (_req, res) => {
  try {
    const result = await syncInstagramStories();
    res.json(result);
  } catch (error) {
    sendError(res, error);
  }
});

export default router;
