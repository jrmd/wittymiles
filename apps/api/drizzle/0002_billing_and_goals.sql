ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "trial_starts_at" timestamp with time zone;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "trial_ends_at" timestamp with time zone;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "subscription_status" text DEFAULT 'trialing' NOT NULL;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "stripe_customer_id" text;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "stripe_subscription_id" text;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "stripe_price_id" text;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "current_period_end" timestamp with time zone;

CREATE UNIQUE INDEX IF NOT EXISTS "users_stripe_customer_id_unique"
  ON "users" USING btree ("stripe_customer_id");

CREATE UNIQUE INDEX IF NOT EXISTS "users_stripe_subscription_id_unique"
  ON "users" USING btree ("stripe_subscription_id");

ALTER TABLE "spruce_profiles"
  ADD COLUMN IF NOT EXISTS "goals" jsonb;
