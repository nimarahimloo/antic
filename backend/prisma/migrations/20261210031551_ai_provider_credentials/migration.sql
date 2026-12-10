-- AlterTable
ALTER TABLE "SiteSetting" ALTER COLUMN "designTokens" SET DATA TYPE JSONB;

-- CreateTable
CREATE TABLE "AIProviderCredential" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "apiKeyEncrypted" TEXT NOT NULL,
    "accountId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIProviderCredential_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AIProviderCredential_providerId_key" ON "AIProviderCredential"("providerId");
