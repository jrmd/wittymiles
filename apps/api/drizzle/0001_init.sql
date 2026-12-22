CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text,
  "display_name" text DEFAULT '' NOT NULL,
  "plan" text DEFAULT 'free' NOT NULL,
  "strava_athlete_id" bigint,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "users_email_unique" UNIQUE("email"),
  CONSTRAINT "users_strava_athlete_id_unique" UNIQUE("strava_athlete_id")
);

CREATE TABLE IF NOT EXISTS "strava_connections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "athlete_id" bigint NOT NULL,
  "access_token" text NOT NULL,
  "refresh_token" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "scope" text DEFAULT '' NOT NULL,
  "athlete_summary" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "strava_connections_user_id_unique" UNIQUE("user_id"),
  CONSTRAINT "strava_connections_athlete_id_unique" UNIQUE("athlete_id"),
  CONSTRAINT "strava_connections_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action
);

CREATE TABLE IF NOT EXISTS "spruce_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "tone" text DEFAULT 'roast' NOT NULL,
  "unit_system" text DEFAULT 'imperial' NOT NULL,
  "title_mode" text DEFAULT 'prefix' NOT NULL,
  "modules" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "custom_footer" text,
  "sport_filters" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "spruce_profiles_user_id_unique" UNIQUE("user_id"),
  CONSTRAINT "spruce_profiles_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action
);

CREATE TABLE IF NOT EXISTS "activity_spruces" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "strava_activity_id" bigint NOT NULL,
  "original_title" text NOT NULL,
  "spruced_title" text NOT NULL,
  "original_description" text DEFAULT '' NOT NULL,
  "spruced_description" text NOT NULL,
  "sport_type" text DEFAULT 'Ride' NOT NULL,
  "distance_meters" integer DEFAULT 0 NOT NULL,
  "max_speed_mps" text DEFAULT '0' NOT NULL,
  "modules_applied" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "watermark_applied" boolean DEFAULT true NOT NULL,
  "status" text DEFAULT 'spruced' NOT NULL,
  "error_message" text,
  "strava_updated_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "activity_spruces_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action
);

CREATE UNIQUE INDEX IF NOT EXISTS "activity_spruces_user_activity_uidx"
  ON "activity_spruces" USING btree ("user_id", "strava_activity_id");

CREATE INDEX IF NOT EXISTS "activity_spruces_strava_activity_id_idx"
  ON "activity_spruces" USING btree ("strava_activity_id");

CREATE TABLE IF NOT EXISTS "webhook_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "object_type" text NOT NULL,
  "object_id" bigint NOT NULL,
  "aspect_type" text NOT NULL,
  "owner_id" bigint NOT NULL,
  "subscription_id" bigint,
  "updates" jsonb,
  "payload" jsonb NOT NULL,
  "status" text DEFAULT 'received' NOT NULL,
  "error_message" text,
  "received_at" timestamp with time zone DEFAULT now() NOT NULL,
  "processed_at" timestamp with time zone
);

CREATE INDEX IF NOT EXISTS "webhook_events_owner_object_idx"
  ON "webhook_events" USING btree ("owner_id", "object_id");

CREATE INDEX IF NOT EXISTS "webhook_events_status_idx"
  ON "webhook_events" USING btree ("status");
