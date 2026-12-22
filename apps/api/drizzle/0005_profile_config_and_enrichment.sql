ALTER TABLE "spruce_profiles"
  ADD COLUMN IF NOT EXISTS "protect_custom_titles" boolean DEFAULT true NOT NULL;

ALTER TABLE "spruce_profiles"
  ADD COLUMN IF NOT EXISTS "module_configs" jsonb;

ALTER TABLE "activity_spruces"
  ADD COLUMN IF NOT EXISTS "moving_time_seconds" integer DEFAULT 0 NOT NULL;

ALTER TABLE "activity_spruces"
  ADD COLUMN IF NOT EXISTS "elevation_gain_meters" integer DEFAULT 0 NOT NULL;

ALTER TABLE "activity_spruces"
  ADD COLUMN IF NOT EXISTS "activity_started_at" timestamp with time zone;

ALTER TABLE "activity_spruces"
  ADD COLUMN IF NOT EXISTS "last_written_description_hash" text;
