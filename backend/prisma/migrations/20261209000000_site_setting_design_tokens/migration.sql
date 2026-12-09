-- Add dynamic design tokens to SiteSetting for live admin theming.
ALTER TABLE "SiteSetting" ADD COLUMN "designTokens" JSON NOT NULL DEFAULT '{}'::json;
