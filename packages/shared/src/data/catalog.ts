import type {
  SampleActivityPreset,
  SpruceGoals,
  SpruceModuleDefinition,
  SpruceProfile,
  TonePreset,
} from "../types";

export const FREE_WATERMARK_TEXT = "Spruced by WittyMiles • wittymiles.com";

export const DEFAULT_GOALS: SpruceGoals = {
  dailyActiveMode: "distance",
  dailyDistanceTargetMeters: 8_047, // ~5 mi
  dailyMinutesTarget: 45,
  yearlyDistanceTargetMeters: 1_931_212, // ~1,200 mi
  streakRestDaysPerWeek: 0,
  beatLastYearEnabled: true,
};

export const SPRUCE_CATALOG: SpruceModuleDefinition[] = [
  // Free Tier (7 modules)
  {
    id: "speed_roast",
    name: "Speed Roast",
    tagline: "Honest max-speed comparisons from potato to warp speed.",
    description:
      "Compares your peak speed against a multi-tier ladder of questionable benchmarks, tailored to your chosen tone.",
    category: "comedy",
    tier: "free",
    defaultEnabled: true,
    sampleOutput:
      "8.1 mph max: you were literally slower than a potato rolling downhill. Somewhere a Yukon Gold just filed a formal sprint protest.",
  },
  {
    id: "daily_miles",
    name: "Daily Miles",
    tagline: "Running total of your mileage for the day.",
    description:
      "Adds this activity to any distance already logged today so your feed tells the full daily story.",
    category: "daily",
    tier: "free",
    defaultEnabled: true,
    sampleOutput: "Today: 4.8 mi (+3.3 mi)",
  },
  {
    id: "bible_verse",
    name: "Daily Bible Verse",
    tagline: "A deterministic verse of endurance, joy, and strength.",
    description:
      "Selects the same uplifting scripture for everyone on a given calendar day so your training log carries meaning.",
    category: "daily",
    tier: "free",
    defaultEnabled: true,
    sampleOutput:
      "\"Those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint.\" (Isaiah 40:31)",
  },
  {
    id: "calorie_translator",
    name: "Calorie Translator",
    tagline: "Converts energy burn into tacos, donuts, or pizza slices.",
    description:
      "Translates workout calories into real-world post-workout fuel math (or estimates burn when missing).",
    category: "stats",
    tier: "free",
    defaultEnabled: true,
    sampleOutput: "~185 kcal (0.7 glazed donuts)",
  },
  {
    id: "daily_active_goal",
    name: "Daily Active Goal",
    tagline: "Tracks daily distance or active minutes with a live progress bar.",
    description:
      "Measures your combined distance or active minutes for the day against your configured target.",
    category: "daily",
    tier: "free",
    defaultEnabled: true,
    sampleOutput: "Daily goal: 4.8 / 5.0 mi (96%)",
  },
  {
    id: "yearly_goal",
    name: "Yearly Goal",
    tagline: "Annual distance progress bar with ahead/behind pace check.",
    description:
      "Compares your year-to-date distance against your yearly goal and calculates whether you are ahead or behind calendar pace.",
    category: "stats",
    tier: "free",
    defaultEnabled: true,
    sampleOutput:
      "2026 goal: ▓▓▓▓▓░░░░░ 54% (642 / 1,200 mi · +93d pace)",
  },
  {
    id: "ytd_counter",
    name: "YTD Counter",
    tagline: "Year-to-date distance, activities, climbing, and Dec 31 projection.",
    description:
      "Summarizes your total year-to-date mileage, activity count, elevation climbed, and projected year-end total.",
    category: "stats",
    tier: "free",
    defaultEnabled: true,
    sampleOutput: "YTD: 642 mi · #84 of 2026 · 28,451 ft",
  },

  // Pro Tier (8 modules)
  {
    id: "ai_title_sprucer",
    name: "Title Sprucer",
    tagline: "Upgrades generic activity titles to match your tone.",
    description:
      "Replaces or prefixes plain titles like 'Morning Ride' with punchy, sport- and mood-aware headlines.",
    category: "comedy",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "The Scenic Route Took Me Hostage | Morning Ride",
  },
  {
    id: "elevation_reality_check",
    name: "Elevation Reality Check",
    tagline: "Turns vertical gain into flights of stairs and landmarks.",
    description:
      "Puts climbing numbers into perspective using stair flights, buildings, and honest commentary.",
    category: "stats",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "1,420 ft climbed (~142 flights of stairs)",
  },
  {
    id: "streak_and_ytd",
    name: "Streak & YTD Progress",
    tagline: "Tracks active day streaks and annual distance goals.",
    description:
      "Highlights consistency streaks and percentage progress toward your year-to-date mileage target.",
    category: "stats",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "14-day streak · 430 / 1,000 mi (43%)",
  },
  {
    id: "weather_excuse",
    name: "Weather Excuse",
    tagline: "Official meteorological justification for your pace.",
    description:
      "Uses temperature, wind speed, and sky conditions to issue a certified alibi for the day's splits.",
    category: "context",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "48 F · rain · 16 mph wind (bonus grit)",
  },
  {
    id: "effort_verdict",
    name: "Effort Verdict",
    tagline: "A sharp summary verdict from heart rate and pacing.",
    description:
      "Reads moving time, elapsed ratio, and average heart rate to deliver a final verdict on how hard you worked.",
    category: "stats",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "168 bpm avg · 96% moving · Full send",
  },
  {
    id: "gear_nudge",
    name: "Gear Nudge",
    tagline: "Reminds you when shoes or chains deserve attention.",
    description:
      "Logs total distance on your active gear and gently flags upcoming replacement or lube milestones.",
    category: "context",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "Pegasus 41: 342 mi",
  },
  {
    id: "daily_wisdom_packs",
    name: "Daily Wisdom Packs",
    tagline: "Rotates Stoic quotes, dad jokes, and endurance lore.",
    description:
      "Serves a deterministic daily nugget from Stoic philosophy, dad-joke vaults, or classic cycling and running lore.",
    category: "daily",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput:
      "\"It never gets easier, you just go faster.\" (Greg LeMond)",
  },
  {
    id: "custom_signoff",
    name: "Custom Sign-off",
    tagline: "Add your own personal sign-off line to activity descriptions.",
    description:
      "Appends your personal sign-off line at the end of spruced Strava descriptions.",
    category: "context",
    tier: "pro",
    defaultEnabled: true,
    sampleOutput: "Miles before emails.",
  },
];

export const TONE_PRESETS: TonePreset[] = [
  {
    id: "roast",
    label: "Roast",
    description: "Playful ribbing that keeps your ego aerodynamic.",
    sampleTitle: "Questionable Decisions on Two Wheels",
  },
  {
    id: "hype",
    label: "Hype",
    description: "Maximum locker-room belief for every mile logged.",
    sampleTitle: "Main Character Energy Out There",
  },
  {
    id: "dry_wit",
    label: "Dry Wit",
    description: "Deadpan observations delivered with zero extra effort.",
    sampleTitle: "Adequate Forward Motion Logged",
  },
  {
    id: "wholesome",
    label: "Wholesome",
    description: "Warm encouragement that celebrates showing up.",
    sampleTitle: "Grateful Miles in Good Company",
  },
  {
    id: "chaotic",
    label: "Chaotic",
    description: "Unhinged group-chat energy with feral snack math.",
    sampleTitle: "Certified Goblin Sprint Protocol",
  },
];

export const SAMPLE_ACTIVITIES: SampleActivityPreset[] = [
  {
    id: "slow-coffee-spin",
    label: "Slow Coffee Spin",
    activity: {
      name: "Morning Coffee Spin",
      sportType: "Ride",
      distanceMeters: 5_310, // ~3.3 mi
      movingTimeSeconds: 1_980, // 33 min
      elapsedTimeSeconds: 2_820, // 47 min (long espresso stop)
      totalElevationGainMeters: 42,
      maxSpeedMps: 3.6, // ~8.05 mph -> triggers "slower than a potato" roast
      averageSpeedMps: 2.68,
      calories: 185,
      averageHeartrate: 108,
      startDateIso: "2026-04-12T08:15:00Z",
      dailyDistanceBeforeMeters: 2_414, // ~1.5 mi earlier walk
      dailyActiveMinutesBefore: 24,
      ytdDistanceMeters: 1_033_200, // ~642 mi
      ytdGoalMeters: 1_931_212, // ~1,200 mi
      ytdActivityCount: 84,
      ytdElevationGainMeters: 8_672, // ~28,450 ft
      mtdDistanceMeters: 115_872, // ~72 mi
      mtdMinutes: 390,
      mtdElevationGainMeters: 1_120,
      ytdMinutes: 4_320,
      lastYearSameDayDistanceMeters: 941_466, // ~585 mi
      streakDays: 6,
      streakRestDaysUsed: 0,
      gearName: "Steel Commuter",
      gearDistanceMeters: 2_253_081, // ~1,400 mi
      weather: {
        tempC: 17,
        feelsLikeC: 16,
        windKph: 6,
        windGustKph: 11,
        windDirectionDeg: 210,
        headwindPercent: 18,
        aqi: 34,
        uvIndex: 3,
        sunriseIso: "2026-04-12T13:34:00Z",
        sunsetIso: "2026-04-13T02:41:00Z",
        isDaylight: true,
        condition: "partly cloudy",
      },
      terrainSplits: {
        climbTimeSeconds: 240,
        descentTimeSeconds: 210,
        flatTimeSeconds: 1_530,
        peaksCrossed: [],
      },
      pacingBreakdown: {
        runTimeSeconds: 1_980,
        walkTimeSeconds: 0,
        pausedTimeSeconds: 840,
        movingPercent: 70,
        stopCount: 3,
      },
    },
  },
  {
    id: "hilly-tempo-run",
    label: "Hilly Tempo Run",
    activity: {
      name: "Lunch Tempo Run",
      sportType: "Run",
      distanceMeters: 10_460, // ~6.5 mi
      movingTimeSeconds: 2_880, // 48 min
      elapsedTimeSeconds: 2_990,
      totalElevationGainMeters: 286, // ~938 ft
      maxSpeedMps: 5.4, // ~12.1 mph
      averageSpeedMps: 3.63,
      calories: 740,
      averageHeartrate: 168,
      startDateIso: "2026-04-15T12:10:00Z",
      dailyDistanceBeforeMeters: 0,
      dailyActiveMinutesBefore: 12,
      ytdDistanceMeters: 692_017, // ~430 mi
      ytdGoalMeters: 1_609_344, // ~1,000 mi
      ytdActivityCount: 61,
      ytdElevationGainMeters: 10_940, // ~35,892 ft
      mtdDistanceMeters: 93_342, // ~58 mi
      mtdMinutes: 410,
      mtdElevationGainMeters: 1_840,
      ytdMinutes: 3_180,
      lastYearSameDayDistanceMeters: 627_644, // ~390 mi
      streakDays: 14,
      streakRestDaysUsed: 1,
      gearName: "Pegasus 41",
      gearDistanceMeters: 550_395, // ~342 mi
      weather: {
        tempC: 21,
        feelsLikeC: 22,
        windKph: 14,
        windGustKph: 26,
        windDirectionDeg: 280,
        headwindPercent: 42,
        aqi: 68,
        uvIndex: 7,
        sunriseIso: "2026-04-15T13:30:00Z",
        sunsetIso: "2026-04-16T02:44:00Z",
        isDaylight: true,
        condition: "sunny",
      },
      terrainSplits: {
        climbTimeSeconds: 1_320,
        descentTimeSeconds: 1_080,
        flatTimeSeconds: 480,
        peaksCrossed: ["Mount Tam", "Ridge Peak"],
      },
      pacingBreakdown: {
        runTimeSeconds: 2_640,
        walkTimeSeconds: 240,
        pausedTimeSeconds: 110,
        movingPercent: 96,
        stopCount: 2,
      },
    },
  },
  {
    id: "rainy-commute",
    label: "Rainy Commute",
    activity: {
      name: "Evening Commute Home",
      sportType: "Ride",
      distanceMeters: 12_875, // ~8.0 mi
      movingTimeSeconds: 2_340, // 39 min
      elapsedTimeSeconds: 2_760,
      totalElevationGainMeters: 118,
      maxSpeedMps: 9.8, // ~21.9 mph
      averageSpeedMps: 5.5,
      calories: 390,
      averageHeartrate: 136,
      startDateIso: "2026-04-18T17:45:00Z",
      dailyDistanceBeforeMeters: 12_875, // morning leg in
      dailyActiveMinutesBefore: 41,
      ytdDistanceMeters: 1_480_596, // ~920 mi
      ytdGoalMeters: 2_414_016, // ~1,500 mi
      ytdActivityCount: 112,
      ytdElevationGainMeters: 14_325, // ~47,000 ft
      mtdDistanceMeters: 231_745, // ~144 mi
      mtdMinutes: 720,
      mtdElevationGainMeters: 2_190,
      ytdMinutes: 5_460,
      lastYearSameDayDistanceMeters: 1_528_876, // ~950 mi
      streakDays: 9,
      streakRestDaysUsed: 0,
      gearName: "All-Road Gravel Bike",
      gearDistanceMeters: 3_942_892, // ~2,450 mi
      weather: {
        tempC: 9,
        feelsLikeC: 5,
        windKph: 26,
        windGustKph: 44,
        windDirectionDeg: 195,
        headwindPercent: 68,
        aqi: 22,
        uvIndex: 1,
        sunriseIso: "2026-04-18T13:26:00Z",
        sunsetIso: "2026-04-18T18:45:00Z",
        isDaylight: true,
        goldenHourMinutes: 14,
        condition: "steady rain",
      },
      terrainSplits: {
        climbTimeSeconds: 660,
        descentTimeSeconds: 480,
        flatTimeSeconds: 1_200,
        peaksCrossed: [],
      },
      pacingBreakdown: {
        runTimeSeconds: 2_340,
        walkTimeSeconds: 0,
        pausedTimeSeconds: 420,
        movingPercent: 85,
        stopCount: 5,
      },
    },
  },
  {
    id: "century-grind",
    label: "Century Grind",
    activity: {
      name: "Saturday Century",
      sportType: "Ride",
      distanceMeters: 160_934, // 100.0 mi
      movingTimeSeconds: 20_520, // 5h 42m
      elapsedTimeSeconds: 23_760, // 6h 36m
      totalElevationGainMeters: 1_960, // ~6,430 ft
      maxSpeedMps: 17.2, // ~38.5 mph
      averageSpeedMps: 7.84,
      calories: 3_840,
      averageHeartrate: 152,
      startDateIso: "2026-04-20T06:30:00Z",
      existingDescription: "Big loop out past the ridge with the Saturday crew.",
      dailyDistanceBeforeMeters: 0,
      dailyActiveMinutesBefore: 0,
      ytdDistanceMeters: 3_862_425, // ~2,400 mi
      ytdGoalMeters: 6_437_376, // ~4,000 mi
      ytdActivityCount: 138,
      ytdElevationGainMeters: 39_624, // ~130,000 ft
      mtdDistanceMeters: 547_177, // ~340 mi
      mtdMinutes: 1_140,
      mtdElevationGainMeters: 6_250,
      ytdMinutes: 9_840,
      lastYearSameDayDistanceMeters: 3_460_090, // ~2,150 mi
      streakDays: 21,
      streakRestDaysUsed: 1,
      gearName: "Carbon Aero Roadie",
      gearDistanceMeters: 5_149_900, // ~3,200 mi
      weather: {
        tempC: 24,
        feelsLikeC: 27,
        windKph: 22,
        windGustKph: 38,
        windDirectionDeg: 315,
        headwindPercent: 51,
        aqi: 48,
        uvIndex: 8,
        sunriseIso: "2026-04-20T06:22:00Z",
        sunsetIso: "2026-04-20T19:48:00Z",
        isDaylight: true,
        condition: "gusty and clear",
      },
      terrainSplits: {
        climbTimeSeconds: 5_820,
        descentTimeSeconds: 4_380,
        flatTimeSeconds: 10_320,
        peaksCrossed: ["Skyline Pass", "Hawk Hill", "Twin Pines Summit"],
      },
      pacingBreakdown: {
        runTimeSeconds: 20_520,
        walkTimeSeconds: 0,
        pausedTimeSeconds: 3_240,
        movingPercent: 86,
        stopCount: 4,
      },
    },
  },
];

export const DEFAULT_FREE_PROFILE: SpruceProfile = {
  enabled: true,
  tone: "roast",
  unitSystem: "imperial",
  titleMode: "keep",
  descriptionMode: "append",
  modules: SPRUCE_CATALOG.map((def) => ({
    id: def.id,
    enabled: def.tier === "free" ? def.defaultEnabled : false,
  })),
  showWatermark: true,
  protectCustomTitles: true,
  sportFilters: [],
  goals: DEFAULT_GOALS,
};

export const DEFAULT_PRO_PROFILE: SpruceProfile = {
  enabled: true,
  tone: "roast",
  unitSystem: "imperial",
  titleMode: "prefix",
  descriptionMode: "append",
  modules: SPRUCE_CATALOG.map((def) => ({
    id: def.id,
    enabled: def.defaultEnabled,
  })),
  customFooter: "Miles before emails.",
  showWatermark: true,
  protectCustomTitles: true,
  sportFilters: [],
  goals: DEFAULT_GOALS,
};
