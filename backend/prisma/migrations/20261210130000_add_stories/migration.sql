-- Instagram-style stories shown on the public site.
-- Rows with source = 'instagram' are synced hourly from the Graph API;
-- rows with source = 'manual' are managed via the admin API.

CREATE TABLE "Story" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'instagram',
    "externalId" TEXT,
    "mediaType" TEXT NOT NULL,
    "mediaUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "permalink" TEXT,
    "caption" TEXT,
    "username" TEXT,
    "avatarUrl" TEXT,
    "publishedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Story_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Story_externalId_key" ON "Story"("externalId");

CREATE INDEX "Story_source_expiresAt_idx" ON "Story"("source", "expiresAt");
