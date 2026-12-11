-- AlterTable: Instagram highlight grouping for stories
ALTER TABLE "Story" ADD COLUMN "groupId" TEXT;
ALTER TABLE "Story" ADD COLUMN "groupTitle" TEXT;
ALTER TABLE "Story" ADD COLUMN "groupCoverUrl" TEXT;
ALTER TABLE "Story" ADD COLUMN "groupOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Story" ADD COLUMN "itemOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Story_groupId_groupOrder_itemOrder_idx" ON "Story"("groupId", "groupOrder", "itemOrder");
