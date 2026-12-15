-- Homepage "texture & colour harmony" backgrounds, keyed by fabric slug.
-- Deliberately separate from CurtainCategory.backgroundImage so the editorial
-- section is not coupled to the category tree.
ALTER TABLE "SiteSetting" ADD COLUMN "harmonyBackgrounds" TEXT;
