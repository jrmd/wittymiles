import { z } from "zod";

export const PlanTierSchema = z.enum(["free", "pro"]);
export type PlanTier = z.infer<typeof PlanTierSchema>;

export const SpruceToneSchema = z.enum([
  "roast",
  "hype",
  "dry_wit",
  "wholesome",
  "chaotic",
]);
export type SpruceTone = z.infer<typeof SpruceToneSchema>;

export const UnitSystemSchema = z.enum(["imperial", "metric"]);
export type UnitSystem = z.infer<typeof UnitSystemSchema>;

export const TitleModeSchema = z.enum(["keep", "replace", "prefix"]);
export type TitleMode = z.infer<typeof TitleModeSchema>;

export const DescriptionModeSchema = z.enum(["append", "replace"]);
export type DescriptionMode = z.infer<typeof DescriptionModeSchema>;

export const SpeedComparisonModeSchema = z.enum(["roast", "animal"]);
export type SpeedComparisonMode = z.infer<typeof SpeedComparisonModeSchema>;

export const SpruceModuleIdSchema = z.enum([
  "speed_roast",
  "daily_miles",
  "bible_verse",
  "calorie_translator",
  "daily_active_goal",
  "yearly_goal",
  "ytd_counter",
  "ai_title_sprucer",
  "elevation_reality_check",
  "streak_and_ytd",
  "weather_excuse",
  "effort_verdict",
  "gear_nudge",
  "daily_wisdom_packs",
  "custom_signoff",
]);
export type SpruceModuleId = z.infer<typeof SpruceModuleIdSchema>;

export const SpruceGoalsSchema = z.object({
  dailyActiveMode: z.enum(["distance", "minutes"]).default("distance"),
  dailyDistanceTargetMeters: z.number().positive().default(8_047), // ~5 mi
  dailyMinutesTarget: z.number().positive().default(45),
  yearlyDistanceTargetMeters: z.number().positive().default(1_931_212), // ~1,200 mi
  monthlyDistanceTargetMeters: z.number().positive().optional(),
  monthlyMinutesTarget: z.number().positive().optional(),
  monthlyElevationTargetMeters: z.number().positive().optional(),
  yearlyMinutesTarget: z.number().positive().optional(),
  yearlyElevationTargetMeters: z.number().positive().optional(),
  raceName: z.string().max(120).optional(),
  raceDateIso: z.string().max(64).optional(),
  raceTargetDistanceMeters: z.number().positive().optional(),
  streakRestDaysPerWeek: z.number().int().min(0).max(6).default(0),
  beatLastYearEnabled: z.boolean().default(true),
});
export type SpruceGoals = z.infer<typeof SpruceGoalsSchema>;

export const SubscriptionStatusSchema = z.enum([
  "trialing",
  "active",
  "free",
  "canceled",
  "past_due",
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export interface EntitlementSummary {
  plan: PlanTier;
  effectivePlan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  isTrialing: boolean;
  trialDaysRemaining: number;
  trialDurationDays: number;
  priceUsdPerYear: number;
  cardRequiredForTrial: boolean;
}

export const MAX_SPRUCE_MODULES = SpruceModuleIdSchema.options.length;
export const MAX_SPORT_FILTERS = 32;
export const MAX_MODULE_OPTIONS = 16;

export const WeatherSchema = z.object({
  tempC: z.number(),
  windKph: z.number().nonnegative(),
  condition: z.string().max(100),
  feelsLikeC: z.number().optional(),
  windGustKph: z.number().nonnegative().optional(),
  windDirectionDeg: z.number().min(0).max(360).optional(),
  headwindPercent: z.number().min(0).max(100).optional(),
  aqi: z.number().nonnegative().optional(),
  uvIndex: z.number().nonnegative().optional(),
  sunriseIso: z.string().max(64).optional(),
  sunsetIso: z.string().max(64).optional(),
  isDaylight: z.boolean().optional(),
  goldenHourMinutes: z.number().nonnegative().optional(),
});
export type ActivityWeather = z.infer<typeof WeatherSchema>;

export const TerrainSplitsSchema = z.object({
  climbTimeSeconds: z.number().nonnegative(),
  descentTimeSeconds: z.number().nonnegative(),
  flatTimeSeconds: z.number().nonnegative(),
  peaksCrossed: z.array(z.string().max(120)).max(10),
});
export type TerrainSplits = z.infer<typeof TerrainSplitsSchema>;

export const PacingBreakdownSchema = z.object({
  runTimeSeconds: z.number().nonnegative(),
  walkTimeSeconds: z.number().nonnegative(),
  pausedTimeSeconds: z.number().nonnegative(),
  movingPercent: z.number().min(0).max(100),
  stopCount: z.number().int().nonnegative(),
});
export type PacingBreakdown = z.infer<typeof PacingBreakdownSchema>;

export const ActivityInputSchema = z.object({
  name: z.string().max(500),
  sportType: z.string().max(64),
  distanceMeters: z.number().nonnegative(),
  movingTimeSeconds: z.number().nonnegative(),
  elapsedTimeSeconds: z.number().nonnegative(),
  totalElevationGainMeters: z.number().nonnegative(),
  maxSpeedMps: z.number().nonnegative(),
  averageSpeedMps: z.number().nonnegative(),
  calories: z.number().nonnegative().optional(),
  averageHeartrate: z.number().positive().optional(),
  startDateIso: z.string().max(64),
  existingDescription: z.string().max(5000).optional(),
  dailyDistanceBeforeMeters: z.number().nonnegative().optional(),
  dailyActiveMinutesBefore: z.number().nonnegative().optional(),
  ytdDistanceMeters: z.number().nonnegative().optional(),
  ytdGoalMeters: z.number().positive().optional(),
  ytdActivityCount: z.number().int().nonnegative().optional(),
  ytdElevationGainMeters: z.number().nonnegative().optional(),
  mtdDistanceMeters: z.number().nonnegative().optional(),
  mtdMinutes: z.number().nonnegative().optional(),
  mtdElevationGainMeters: z.number().nonnegative().optional(),
  ytdMinutes: z.number().nonnegative().optional(),
  lastYearYtdDistanceMeters: z.number().nonnegative().optional(),
  lastYearSameDayDistanceMeters: z.number().nonnegative().optional(),
  roastVariantSeed: z.number().int().optional(),
  streakDays: z.number().int().nonnegative().optional(),
  streakRestDaysUsed: z.number().int().nonnegative().optional(),
  gearName: z.string().max(200).optional(),
  gearDistanceMeters: z.number().nonnegative().optional(),
  weather: WeatherSchema.optional(),
  terrainSplits: TerrainSplitsSchema.optional(),
  pacingBreakdown: PacingBreakdownSchema.optional(),
});
export type ActivityInput = z.infer<typeof ActivityInputSchema>;

export const SpruceModuleConfigSchema = z.object({
  id: SpruceModuleIdSchema,
  enabled: z.boolean(),
  options: z
    .record(z.string().max(64), z.unknown())
    .refine((obj) => Object.keys(obj).length <= MAX_MODULE_OPTIONS, {
      message: "Too many module options",
    })
    .optional(),
});
export type SpruceModuleConfig = z.infer<typeof SpruceModuleConfigSchema>;

export const SpruceProfileSchema = z.object({
  enabled: z.boolean(),
  tone: SpruceToneSchema,
  unitSystem: UnitSystemSchema,
  titleMode: TitleModeSchema,
  descriptionMode: DescriptionModeSchema.optional(),
  modules: z
    .array(SpruceModuleConfigSchema)
    .max(MAX_SPRUCE_MODULES)
    .refine((mods) => new Set(mods.map((m) => m.id)).size === mods.length, {
      message: "Duplicate module IDs are not allowed",
    }),
  customFooter: z.string().max(500).optional(),
  showWatermark: z.boolean().optional(),
  protectCustomTitles: z.boolean().optional(),
  sportFilters: z.array(z.string().max(64)).max(MAX_SPORT_FILTERS),
  goals: SpruceGoalsSchema.optional(),
});
export type SpruceProfile = z.infer<typeof SpruceProfileSchema>;

export type SpruceModuleCategory = "comedy" | "daily" | "stats" | "context";

export interface SpruceModuleDefinition {
  id: SpruceModuleId;
  name: string;
  tagline: string;
  description: string;
  category: SpruceModuleCategory;
  tier: PlanTier;
  defaultEnabled: boolean;
  sampleOutput: string;
}

export interface SpruceSection {
  moduleId: SpruceModuleId;
  label: string;
  text: string;
}

export interface SpruceResult {
  title: string;
  description: string;
  modulesApplied: SpruceModuleId[];
  proLockedModules: SpruceModuleId[];
  watermarkApplied: boolean;
  watermarkText: string | null;
  sections: SpruceSection[];
}

export interface TonePreset {
  id: SpruceTone;
  label: string;
  description: string;
  sampleTitle: string;
}

export interface SampleActivityPreset {
  id: string;
  label: string;
  activity: ActivityInput;
}

export interface WatermarkResult {
  text: string;
  watermarkApplied: boolean;
  watermarkText: string | null;
}

export interface SpruceActivityInput {
  activity: ActivityInput;
  profile: SpruceProfile;
  plan: PlanTier;
}
