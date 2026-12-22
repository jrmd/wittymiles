import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').unique(),
  displayName: text('display_name').notNull().default(''),
  plan: text('plan').notNull().default('free'),
  stravaAthleteId: bigint('strava_athlete_id', { mode: 'number' }).unique(),
  stravaAthleteHash: text('strava_athlete_hash').unique(),
  sessionVersion: integer('session_version').notNull().default(1),
  trialStartsAt: timestamp('trial_starts_at', { withTimezone: true }),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  subscriptionStatus: text('subscription_status').notNull().default('trialing'),
  stripeCustomerId: text('stripe_customer_id').unique(),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  stripePriceId: text('stripe_price_id'),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const stravaConnections = pgTable('strava_connections', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  athleteId: bigint('athlete_id', { mode: 'number' }).notNull().unique(),
  accessToken: text('access_token').notNull(),
  refreshToken: text('refresh_token').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  scope: text('scope').notNull().default(''),
  athleteSummary: jsonb('athlete_summary').$type<Record<string, unknown> | null>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const spruceProfiles = pgTable('spruce_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  enabled: boolean('enabled').notNull().default(true),
  tone: text('tone').notNull().default('roast'),
  unitSystem: text('unit_system').notNull().default('imperial'),
  titleMode: text('title_mode').notNull().default('prefix'),
  descriptionMode: text('description_mode').notNull().default('append'),
  protectCustomTitles: boolean('protect_custom_titles').notNull().default(true),
  modules: jsonb('modules').$type<string[]>().notNull().default([]),
  moduleConfigs: jsonb('module_configs').$type<Array<{ id: string; enabled: boolean; options?: Record<string, unknown> }> | null>(),
  customFooter: text('custom_footer'),
  showWatermark: boolean('show_watermark').notNull().default(true),
  sportFilters: jsonb('sport_filters').$type<string[]>().notNull().default([]),
  goals: jsonb('goals').$type<Record<string, unknown> | null>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const activitySpruces = pgTable(
  'activity_spruces',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    stravaActivityId: bigint('strava_activity_id', { mode: 'number' }).notNull(),
    originalTitle: text('original_title').notNull(),
    sprucedTitle: text('spruced_title').notNull(),
    originalDescription: text('original_description').notNull().default(''),
    sprucedDescription: text('spruced_description').notNull(),
    sportType: text('sport_type').notNull().default('Ride'),
    distanceMeters: integer('distance_meters').notNull().default(0),
    movingTimeSeconds: integer('moving_time_seconds').notNull().default(0),
    elevationGainMeters: integer('elevation_gain_meters').notNull().default(0),
    activityStartedAt: timestamp('activity_started_at', { withTimezone: true }),
    lastWrittenDescriptionHash: text('last_written_description_hash'),
    maxSpeedMps: text('max_speed_mps').notNull().default('0'),
    modulesApplied: jsonb('modules_applied').$type<string[]>().notNull().default([]),
    watermarkApplied: boolean('watermark_applied').notNull().default(true),
    status: text('status').notNull().default('spruced'),
    errorMessage: text('error_message'),
    stravaUpdatedAt: timestamp('strava_updated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('activity_spruces_user_activity_uidx').on(table.userId, table.stravaActivityId),
    index('activity_spruces_strava_activity_id_idx').on(table.stravaActivityId),
  ],
);

export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    objectType: text('object_type').notNull(),
    objectId: bigint('object_id', { mode: 'number' }).notNull(),
    aspectType: text('aspect_type').notNull(),
    ownerId: bigint('owner_id', { mode: 'number' }).notNull(),
    subscriptionId: bigint('subscription_id', { mode: 'number' }),
    updates: jsonb('updates').$type<Record<string, unknown> | null>(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: text('status').notNull().default('received'),
    errorMessage: text('error_message'),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [
    index('webhook_events_owner_object_idx').on(table.ownerId, table.objectId),
    index('webhook_events_status_idx').on(table.status),
  ],
);

export const trialRedemptions = pgTable('trial_redemptions', {
  athleteHash: text('athlete_hash').primaryKey(),
  trialStartsAt: timestamp('trial_starts_at', { withTimezone: true }).notNull(),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type TrialRedemption = typeof trialRedemptions.$inferSelect;
export type NewTrialRedemption = typeof trialRedemptions.$inferInsert;

export type StravaConnection = typeof stravaConnections.$inferSelect;
export type NewStravaConnection = typeof stravaConnections.$inferInsert;

export type SpruceProfile = typeof spruceProfiles.$inferSelect;
export type NewSpruceProfile = typeof spruceProfiles.$inferInsert;

export type ActivitySpruce = typeof activitySpruces.$inferSelect;
export type NewActivitySpruce = typeof activitySpruces.$inferInsert;

export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type NewWebhookEvent = typeof webhookEvents.$inferInsert;
