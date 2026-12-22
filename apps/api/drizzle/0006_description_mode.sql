ALTER TABLE "spruce_profiles"
  ADD COLUMN IF NOT EXISTS "description_mode" text DEFAULT 'append' NOT NULL;
