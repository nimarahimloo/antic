-- CreateTable
CREATE TABLE "InstagramProfile" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "username" TEXT,
    "name" TEXT,
    "biography" TEXT,
    "avatarUrl" TEXT,
    "followersCount" INTEGER,
    "mediaCount" INTEGER,
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstagramProfile_pkey" PRIMARY KEY ("id")
);

