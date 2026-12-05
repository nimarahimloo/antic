-- Durable queue state for asynchronous AI image generation.
CREATE TABLE "AIImageJob" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "conversationId" TEXT,
  "requestKey" TEXT,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "payloadJson" TEXT NOT NULL,
  "resultFileId" TEXT,
  "resultJson" TEXT,
  "provider" TEXT,
  "model" TEXT,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "AIImageJob_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AIImageJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AIImageJob_requestKey_key" ON "AIImageJob"("requestKey");
CREATE INDEX "AIImageJob_userId_status_createdAt_idx" ON "AIImageJob"("userId", "status", "createdAt");
CREATE INDEX "AIImageJob_status_updatedAt_idx" ON "AIImageJob"("status", "updatedAt");
