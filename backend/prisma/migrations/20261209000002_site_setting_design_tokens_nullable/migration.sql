-- Make designTokens nullable in SiteSetting
ALTER TABLE "SiteSetting" ALTER COLUMN "designTokens" DROP NOT NULL;
