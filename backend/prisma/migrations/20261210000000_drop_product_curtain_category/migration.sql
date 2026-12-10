-- DropForeignKey
ALTER TABLE "Product" DROP CONSTRAINT "Product_curtainCategoryId_fkey";

-- DropIndex
DROP INDEX "Product_curtainCategoryId_idx";

-- AlterTable
ALTER TABLE "Product" DROP COLUMN "curtainCategoryId";
