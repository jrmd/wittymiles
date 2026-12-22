ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "session_version" integer DEFAULT 1 NOT NULL;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "strava_athlete_hash" text;

CREATE UNIQUE INDEX IF NOT EXISTS "users_strava_athlete_hash_unique"
  ON "users" USING btree ("strava_athlete_hash");

CREATE TABLE IF NOT EXISTS "trial_redemptions" (
  "athlete_hash" text PRIMARY KEY NOT NULL,
  "trial_starts_at" timestamp with time zone NOT NULL,
  "trial_ends_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
