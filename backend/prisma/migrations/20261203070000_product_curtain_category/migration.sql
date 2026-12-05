ALTER TABLE "Product" ADD COLUMN "curtainCategoryId" TEXT;

CREATE INDEX "Product_curtainCategoryId_idx" ON "Product"("curtainCategoryId");

ALTER TABLE "Product"
ADD CONSTRAINT "Product_curtainCategoryId_fkey"
FOREIGN KEY ("curtainCategoryId") REFERENCES "CurtainCategory"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
