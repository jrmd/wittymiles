export {
  PlanTierSchema,
  SpruceToneSchema,
  UnitSystemSchema,
  TitleModeSchema,
  SpeedComparisonModeSchema,
  SpruceModuleIdSchema,
  SpruceGoalsSchema,
  SubscriptionStatusSchema,
  MAX_SPRUCE_MODULES,
  MAX_SPORT_FILTERS,
  MAX_MODULE_OPTIONS,
  WeatherSchema,
  TerrainSplitsSchema,
  PacingBreakdownSchema,
  ActivityInputSchema,
  SpruceModuleConfigSchema,
  SpruceProfileSchema,
} from "./types";

export type {
  PlanTier,
  SpruceTone,
  UnitSystem,
  TitleMode,
  SpeedComparisonMode,
  SpruceModuleId,
  SpruceGoals,
  SubscriptionStatus,
  EntitlementSummary,
  ActivityWeather,
  TerrainSplits,
  PacingBreakdown,
  ActivityInput,
  SpruceModuleConfig,
  SpruceProfile,
  SpruceModuleCategory,
  SpruceModuleDefinition,
  SpruceSection,
  SpruceResult,
  TonePreset,
  SampleActivityPreset,
  WatermarkResult,
  SpruceActivityInput,
} from "./types";

export {
  TRIAL_DURATION_DAYS,
  PRO_ANNUAL_PRICE_USD,
  computeEntitlement,
} from "./billing";
export type { ComputeEntitlementInput } from "./billing";

export {
  FREE_WATERMARK_TEXT,
  DEFAULT_GOALS,
  SPRUCE_CATALOG,
  TONE_PRESETS,
  SAMPLE_ACTIVITIES,
  DEFAULT_FREE_PROFILE,
  DEFAULT_PRO_PROFILE,
} from "./data/catalog";

export {
  BIBLE_VERSES,
  WISDOM_PACKS,
  extractDateKey,
  dateKeyToDayIndex,
  getDailyBibleVerse,
  getDailyWisdom,
} from "./data/verses";
export type { BibleVerse, WisdomPackId, WisdomEntry } from "./data/verses";

export {
  SPEED_BENCHMARKS,
  SPEED_BENCHMARK_COUNT,
  SPEED_LADDER,
  formatSpeedValue,
  getSpeedComparisonDetails,
  getSpeedRoastLine,
} from "./data/speedLadder";
export type {
  SpeedBenchmark,
  SpeedComparisonDetails,
  SpeedTier,
} from "./data/speedLadder";

export {
  MANAGED_DIVIDER,
  applyWatermark,
  composeManagedDescription,
  splitManagedDescription,
  spruceActivity,
} from "./spruce/engine";

export {
  computeHeadwindPercent,
  computePacingBreakdownFromStreams,
  computeTerrainSplitsFromStreams,
  isDefaultStravaTitle,
} from "./spruce/modules";
