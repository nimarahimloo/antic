-- PostgreSQL baseline migration for backend/prisma/schema.prisma.
-- Historical SQLite Product columns not present in the current Prisma model are intentionally omitted.

-- Create tables and foreign keys
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT,
    "phone" TEXT,
    "googleId" TEXT,
    "passwordHash" TEXT,
    "fullName" TEXT,
    "role" TEXT NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Address" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "fullName" TEXT,
    "phone" TEXT,
    "province" TEXT,
    "city" TEXT,
    "address" TEXT NOT NULL,
    "postalCode" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "CurtainModel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categorySlug" TEXT NOT NULL,
    "subcategory" TEXT,
    "fabric" TEXT,
    "color" TEXT,
    "colorCode" TEXT,
    "material" TEXT,
    "texture" TEXT,
    "image" TEXT,
    "installImage" TEXT,
    "installStatus" TEXT,
    "installScore" DOUBLE PRECISION,
    "installReview" TEXT,
    "installPending" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "CurtainCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "subcategories" TEXT,
    "inCatalog" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "mechanism" TEXT,
    "backgroundImage" TEXT,
    "backgroundGradient" TEXT
);

CREATE TABLE "PortfolioCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "subcategories" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "coverImage" TEXT,
    "images" TEXT,
    "categorySlug" TEXT NOT NULL DEFAULT '',
    "subcategory" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "ConsultationRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "city" TEXT,
    "spaceType" TEXT,
    "message" TEXT,
    "reference" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "RenderTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "style" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "InstallReference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "style" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "SavedDesign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "curtainStyle" TEXT,
    "curtainModelId" TEXT,
    "curtainModelCode" TEXT,
    "color" TEXT,
    "designerName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "VirtualWindowSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "wallColor" TEXT,
    "frameColor" TEXT,
    "railColor" TEXT,
    "viewImage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "gallery" TEXT,
    "categoryId" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "ribbon" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "ShopCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "AIConversation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'گفتگوی جدید',
    "provider" TEXT,
    "model" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AIConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AIChatMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "partsJson" TEXT NOT NULL DEFAULT '[]',
    "provider" TEXT,
    "model" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "totalTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIChatMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AIFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "conversationId" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'input',
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "sha256" TEXT,
    "requestKey" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "prompt" TEXT,
    "metadataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIFile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIFile_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "AIUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'success',
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "units" INTEGER NOT NULL DEFAULT 1,
    "estimatedCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AIMemory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "conversationId" TEXT,
    "type" TEXT NOT NULL,
    "category" TEXT,
    "content" TEXT NOT NULL,
    "sourceMessageId" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "importance" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(3),
    "metadataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AIMemory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AIMemory_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "_CurtainModelRelatedProjects" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_CurtainModelRelatedProjects_A_fkey" FOREIGN KEY ("A") REFERENCES "CurtainModel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_CurtainModelRelatedProjects_B_fkey" FOREIGN KEY ("B") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "_ProductRelatedProjects" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_ProductRelatedProjects_A_fkey" FOREIGN KEY ("A") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_ProductRelatedProjects_B_fkey" FOREIGN KEY ("B") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Collection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "coverImage" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "seoCanonicalUrl" TEXT,
    "seoRobots" TEXT,
    "seoOgTitle" TEXT,
    "seoOgDescription" TEXT,
    "seoOgImage" TEXT,
    "seoTwitterCard" TEXT,
    "seoTwitterTitle" TEXT,
    "seoTwitterDescription" TEXT,
    "seoTwitterImage" TEXT
);

CREATE TABLE "CollectionProduct" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collectionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectionProduct_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CollectionProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "CollectionCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collectionId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectionCategory_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CollectionCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CurtainCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "CollectionProject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collectionId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectionProject_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CollectionProject_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Media" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "filename" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "storagePath" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "webpUrl" TEXT,
    "webpSize" INTEGER,
    "originalSize" INTEGER,
    "originalMimeType" TEXT,
    "sha256" TEXT,
    "alt" TEXT,
    "caption" TEXT,
    "title" TEXT,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Media_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "MediaUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mediaId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MediaUsage_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "SiteSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL DEFAULT 'main',
    "logoUrl" TEXT,
    "heroSlides" TEXT,
    "pageHeroes" TEXT,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "seoKeywords" TEXT,
    "canonicalUrl" TEXT,
    "robotsPolicy" TEXT,
    "ogTitle" TEXT,
    "ogDescription" TEXT,
    "ogImage" TEXT,
    "twitterCard" TEXT,
    "twitterTitle" TEXT,
    "twitterDescription" TEXT,
    "twitterImage" TEXT,
    "organizationName" TEXT,
    "organizationLogo" TEXT,
    "sitemapEnabled" BOOLEAN NOT NULL DEFAULT true,
    "verificationGoogle" TEXT,
    "verificationBing" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "diagnostic_problems" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "category" TEXT NOT NULL DEFAULT 'general',
    "frontend_url" TEXT,
    "backend_url" TEXT,
    "error_message" TEXT,
    "steps_to_reproduce" TEXT,
    "fix_notes" TEXT,
    "tested_by" TEXT,
    "tested_at" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL
);

-- Add SEO fields introduced after the original SQLite schema
ALTER TABLE "CurtainCategory" ADD COLUMN "seoCanonicalUrl" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoOgDescription" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoOgImage" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoOgTitle" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoRobots" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoTwitterCard" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoTwitterDescription" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoTwitterImage" TEXT;
ALTER TABLE "CurtainCategory" ADD COLUMN "seoTwitterTitle" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoCanonicalUrl" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoOgDescription" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoOgImage" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoOgTitle" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoRobots" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoTwitterCard" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoTwitterDescription" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoTwitterImage" TEXT;
ALTER TABLE "CurtainModel" ADD COLUMN "seoTwitterTitle" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoCanonicalUrl" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoOgDescription" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoOgImage" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoOgTitle" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoRobots" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoTwitterCard" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoTwitterDescription" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoTwitterImage" TEXT;
ALTER TABLE "PortfolioCategory" ADD COLUMN "seoTwitterTitle" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoCanonicalUrl" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoOgDescription" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoOgImage" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoOgTitle" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoRobots" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoTwitterCard" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoTwitterDescription" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoTwitterImage" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoTwitterTitle" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoCanonicalUrl" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoOgDescription" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoOgImage" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoOgTitle" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoRobots" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoTwitterCard" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoTwitterDescription" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoTwitterImage" TEXT;
ALTER TABLE "Project" ADD COLUMN "seoTwitterTitle" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoCanonicalUrl" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoOgDescription" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoOgImage" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoOgTitle" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoRobots" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoTwitterCard" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoTwitterDescription" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoTwitterImage" TEXT;
ALTER TABLE "ShopCategory" ADD COLUMN "seoTwitterTitle" TEXT;

-- Create indexes
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");
CREATE INDEX "Address_userId_idx" ON "Address"("userId");
CREATE INDEX "CurtainModel_categorySlug_idx" ON "CurtainModel"("categorySlug");
CREATE INDEX "CurtainModel_code_idx" ON "CurtainModel"("code");
CREATE UNIQUE INDEX "CurtainCategory_slug_key" ON "CurtainCategory"("slug");
CREATE UNIQUE INDEX "PortfolioCategory_slug_key" ON "PortfolioCategory"("slug");
CREATE INDEX "Project_categorySlug_idx" ON "Project"("categorySlug");
CREATE INDEX "ConsultationRequest_status_idx" ON "ConsultationRequest"("status");
CREATE INDEX "RenderTemplate_style_idx" ON "RenderTemplate"("style");
CREATE INDEX "InstallReference_style_idx" ON "InstallReference"("style");
CREATE UNIQUE INDEX "SiteSetting_key_key" ON "SiteSetting"("key");
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
CREATE INDEX "Product_visible_idx" ON "Product"("visible");
CREATE UNIQUE INDEX "ShopCategory_slug_key" ON "ShopCategory"("slug");
CREATE INDEX "AIConversation_userId_updatedAt_idx" ON "AIConversation"("userId", "updatedAt");
CREATE INDEX "AIChatMessage_conversationId_createdAt_idx" ON "AIChatMessage"("conversationId", "createdAt");
CREATE UNIQUE INDEX "AIFile_requestKey_key" ON "AIFile"("requestKey");
CREATE INDEX "AIFile_userId_conversationId_kind_idx" ON "AIFile"("userId", "conversationId", "kind");
CREATE INDEX "AIFile_createdAt_idx" ON "AIFile"("createdAt");
CREATE INDEX "AIUsage_userId_createdAt_idx" ON "AIUsage"("userId", "createdAt");
CREATE INDEX "AIUsage_userId_operation_createdAt_idx" ON "AIUsage"("userId", "operation", "createdAt");
CREATE INDEX "AIMemory_userId_type_idx" ON "AIMemory"("userId", "type");
CREATE INDEX "AIMemory_userId_category_idx" ON "AIMemory"("userId", "category");
CREATE INDEX "AIMemory_userId_importance_idx" ON "AIMemory"("userId", "importance");
CREATE INDEX "AIMemory_userId_createdAt_idx" ON "AIMemory"("userId", "createdAt");
CREATE INDEX "AIMemory_conversationId_idx" ON "AIMemory"("conversationId");
CREATE UNIQUE INDEX "_CurtainModelRelatedProjects_AB_unique" ON "_CurtainModelRelatedProjects"("A", "B");
CREATE INDEX "_CurtainModelRelatedProjects_B_index" ON "_CurtainModelRelatedProjects"("B");
CREATE UNIQUE INDEX "_ProductRelatedProjects_AB_unique" ON "_ProductRelatedProjects"("A", "B");
CREATE INDEX "_ProductRelatedProjects_B_index" ON "_ProductRelatedProjects"("B");
CREATE UNIQUE INDEX "Collection_slug_key" ON "Collection"("slug");
CREATE INDEX "Collection_active_order_idx" ON "Collection"("active", "order");
CREATE INDEX "Collection_slug_idx" ON "Collection"("slug");
CREATE INDEX "CollectionProduct_collectionId_idx" ON "CollectionProduct"("collectionId");
CREATE INDEX "CollectionProduct_productId_idx" ON "CollectionProduct"("productId");
CREATE UNIQUE INDEX "CollectionProduct_collectionId_productId_key" ON "CollectionProduct"("collectionId", "productId");
CREATE INDEX "CollectionCategory_collectionId_idx" ON "CollectionCategory"("collectionId");
CREATE INDEX "CollectionCategory_categoryId_idx" ON "CollectionCategory"("categoryId");
CREATE UNIQUE INDEX "CollectionCategory_collectionId_categoryId_key" ON "CollectionCategory"("collectionId", "categoryId");
CREATE INDEX "CollectionProject_collectionId_idx" ON "CollectionProject"("collectionId");
CREATE INDEX "CollectionProject_projectId_idx" ON "CollectionProject"("projectId");
CREATE UNIQUE INDEX "CollectionProject_collectionId_projectId_key" ON "CollectionProject"("collectionId", "projectId");
CREATE UNIQUE INDEX "Media_sha256_key" ON "Media"("sha256");
CREATE INDEX "Media_uploadedById_idx" ON "Media"("uploadedById");
CREATE INDEX "Media_sha256_idx" ON "Media"("sha256");
CREATE INDEX "Media_mimeType_idx" ON "Media"("mimeType");
CREATE INDEX "Media_createdAt_idx" ON "Media"("createdAt");
CREATE INDEX "Media_url_idx" ON "Media"("url");
CREATE INDEX "Media_webpUrl_idx" ON "Media"("webpUrl");
CREATE INDEX "MediaUsage_mediaId_idx" ON "MediaUsage"("mediaId");
CREATE INDEX "MediaUsage_entityType_entityId_idx" ON "MediaUsage"("entityType", "entityId");
CREATE INDEX "MediaUsage_entityType_entityId_fieldName_idx" ON "MediaUsage"("entityType", "entityId", "fieldName");
CREATE UNIQUE INDEX "MediaUsage_mediaId_entityType_entityId_fieldName_key" ON "MediaUsage"("mediaId", "entityType", "entityId", "fieldName");
CREATE INDEX "diagnostic_problems_status_idx" ON "diagnostic_problems" ("status");
CREATE INDEX "diagnostic_problems_severity_idx" ON "diagnostic_problems" ("severity");
CREATE INDEX "diagnostic_problems_category_idx" ON "diagnostic_problems" ("category");
CREATE INDEX "diagnostic_problems_created_at_idx" ON "diagnostic_problems" ("created_at");
