ALTER TABLE "spruce_profiles"
  ADD COLUMN IF NOT EXISTS "show_watermark" boolean DEFAULT true NOT NULL;
