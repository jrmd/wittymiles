import { describe, expect, it } from "vitest";
import {
  ActivityInputSchema,
  applyWatermark,
  BIBLE_VERSES,
  composeManagedDescription,
  computeEntitlement,
  computeHeadwindPercent,
  computePacingBreakdownFromStreams,
  computeTerrainSplitsFromStreams,
  DEFAULT_FREE_PROFILE,
  DEFAULT_GOALS,
  DEFAULT_PRO_PROFILE,
  FREE_WATERMARK_TEXT,
  getDailyBibleVerse,
  getDailyWisdom,
  getSpeedComparisonDetails,
  getSpeedRoastLine,
  isDefaultStravaTitle,
  MANAGED_DIVIDER,
  MAX_SPRUCE_MODULES,
  PacingBreakdownSchema,
  PRO_ANNUAL_PRICE_USD,
  SAMPLE_ACTIVITIES,
  SPEED_BENCHMARK_COUNT,
  SPEED_BENCHMARKS,
  SpeedComparisonModeSchema,
  splitManagedDescription,
  spruceActivity,
  SPRUCE_CATALOG,
  SpruceGoalsSchema,
  SpruceProfileSchema,
  TerrainSplitsSchema,
  TONE_PRESETS,
  TRIAL_DURATION_DAYS,
  type ActivityInput,
  type SpruceProfile,
  type SpruceTone,
} from "../index";

function getPreset(id: string): ActivityInput {
  const found = SAMPLE_ACTIVITIES.find((preset) => preset.id === id);
  if (!found) {
    throw new Error(`Missing sample activity preset: ${id}`);
  }
  return found.activity;
}

describe("catalog & schemas", () => {
  it("defines 15 modules with 7 free and 8 pro", () => {
    expect(SPRUCE_CATALOG).toHaveLength(15);
    const free = SPRUCE_CATALOG.filter((m) => m.tier === "free");
    const pro = SPRUCE_CATALOG.filter((m) => m.tier === "pro");
    expect(free.map((m) => m.id).sort()).toEqual([
      "bible_verse",
      "calorie_translator",
      "daily_active_goal",
      "daily_miles",
      "speed_roast",
      "yearly_goal",
      "ytd_counter",
    ]);
    expect(pro).toHaveLength(8);
  });

  it("parses default SpruceGoals", () => {
    const parsed = SpruceGoalsSchema.parse({});
    expect(parsed).toEqual(DEFAULT_GOALS);
  });

  it("defines all 5 tone presets", () => {
    expect(TONE_PRESETS.map((t) => t.id)).toEqual([
      "roast",
      "hype",
      "dry_wit",
      "wholesome",
      "chaotic",
    ]);
  });

  it("validates sample activities and default profiles with Zod", () => {
    expect(SAMPLE_ACTIVITIES.map((s) => s.id)).toEqual([
      "slow-coffee-spin",
      "hilly-tempo-run",
      "rainy-commute",
      "century-grind",
    ]);
    for (const preset of SAMPLE_ACTIVITIES) {
      expect(() => ActivityInputSchema.parse(preset.activity)).not.toThrow();
    }
    expect(() => SpruceProfileSchema.parse(DEFAULT_FREE_PROFILE)).not.toThrow();
    expect(() => SpruceProfileSchema.parse(DEFAULT_PRO_PROFILE)).not.toThrow();
  });

  it("includes at least 32 Bible verses", () => {
    expect(BIBLE_VERSES.length).toBeGreaterThanOrEqual(32);
  });

  it("rejects more than MAX_SPRUCE_MODULES or duplicate module IDs in SpruceProfileSchema", () => {
    const tooManyModules = Array.from({ length: MAX_SPRUCE_MODULES + 1 }, (_, i) => ({
      id: "speed_roast" as const,
      enabled: i === 0,
    }));
    expect(() =>
      SpruceProfileSchema.parse({
        ...DEFAULT_FREE_PROFILE,
        modules: tooManyModules,
      }),
    ).toThrow();

    const duplicateModules = [
      { id: "speed_roast" as const, enabled: true },
      { id: "speed_roast" as const, enabled: true },
    ];
    expect(() =>
      SpruceProfileSchema.parse({
        ...DEFAULT_FREE_PROFILE,
        modules: duplicateModules,
      }),
    ).toThrow(/Duplicate module IDs/);
  });

  it("deduplicates repeated module entries inside spruceActivity", () => {
    const activity = getPreset("slow-coffee-spin");
    const result = spruceActivity({
      activity,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        modules: [
          { id: "speed_roast", enabled: true },
          { id: "speed_roast", enabled: true },
          { id: "daily_miles", enabled: true },
          { id: "daily_miles", enabled: true },
        ],
      },
      plan: "free",
    });

    expect(result.modulesApplied).toEqual(["speed_roast", "daily_miles"]);
    expect(result.sections).toHaveLength(2);
  });

  it("overwrites existing description without divider when descriptionMode is replace", () => {
    const activity: ActivityInput = {
      ...getPreset("century-grind"),
      existingDescription: "Original ride notes that should be replaced.",
    };
    const result = spruceActivity({
      activity,
      profile: {
        ...DEFAULT_PRO_PROFILE,
        descriptionMode: "replace",
        showWatermark: false,
        modules: [
          { id: "daily_miles", enabled: true },
          { id: "calorie_translator", enabled: true },
        ],
      },
      plan: "pro",
    });

    expect(result.description).not.toContain("Original ride notes");
    expect(result.description).not.toContain("───");
    expect(result.description.split("\n")).toHaveLength(2);
  });
});

describe("applyWatermark", () => {
  it("always appends exact WittyMiles watermark on Free plan even when showWatermark is false", () => {
    const res = applyWatermark("Solid morning loop.", "free");
    expect(res.watermarkApplied).toBe(true);
    expect(res.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(res.text).toBe(`Solid morning loop.\n\n—\n${FREE_WATERMARK_TEXT}`);

    const forced = applyWatermark("Solid morning loop.", "free", "Ignored", false);
    expect(forced.watermarkApplied).toBe(true);
    expect(forced.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(forced.text).toBe(`Solid morning loop.\n\n—\n${FREE_WATERMARK_TEXT}`);
    expect(forced.text).not.toContain("Ignored");
  });

  it("is idempotent when Free watermark is already appended", () => {
    const once = applyWatermark("Loop done.", "free");
    const twice = applyWatermark(once.text, "free");
    expect(twice.text).toBe(once.text);
    expect(twice.watermarkApplied).toBe(true);
  });

  it("keeps watermark on Pro by default and appends custom footer before it", () => {
    const noFooter = applyWatermark("Clean summary.", "pro");
    expect(noFooter.watermarkApplied).toBe(true);
    expect(noFooter.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(noFooter.text).toBe(`Clean summary.\n\n—\n${FREE_WATERMARK_TEXT}`);

    const withFooter = applyWatermark("Clean summary.", "pro", "See you on the climb.");
    expect(withFooter.watermarkApplied).toBe(true);
    expect(withFooter.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(withFooter.text).toBe(
      `Clean summary.\n\nSee you on the climb.\n\n—\n${FREE_WATERMARK_TEXT}`,
    );

    const twice = applyWatermark(withFooter.text, "pro", "See you on the climb.");
    expect(twice.text).toBe(withFooter.text);
    expect(twice.watermarkApplied).toBe(true);
  });

  it("removes watermark on Pro plan when showWatermark is false and appends custom footer when provided", () => {
    const noFooter = applyWatermark("Clean summary.", "pro", undefined, false);
    expect(noFooter.watermarkApplied).toBe(false);
    expect(noFooter.watermarkText).toBeNull();
    expect(noFooter.text).toBe("Clean summary.");

    const withFooter = applyWatermark("Clean summary.", "pro", "See you on the climb.", false);
    expect(withFooter.watermarkApplied).toBe(false);
    expect(withFooter.watermarkText).toBeNull();
    expect(withFooter.text).toBe("Clean summary.\n\nSee you on the climb.");
    expect(withFooter.text).not.toContain(FREE_WATERMARK_TEXT);
  });
});

describe("spruceActivity plan gating & watermarks", () => {
  it("enforces Free watermark and locks Pro modules when requested on Free", () => {
    const activity = getPreset("century-grind");
    const result = spruceActivity({
      activity,
      profile: {
        ...DEFAULT_PRO_PROFILE,
        titleMode: "replace",
      },
      plan: "free",
    });

    expect(result.watermarkApplied).toBe(true);
    expect(result.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(result.description.endsWith(`\n\n—\n${FREE_WATERMARK_TEXT}`)).toBe(true);
    expect(result.title).toBe(activity.name); // ai_title_sprucer locked on Free
    expect(result.modulesApplied.sort()).toEqual([
      "bible_verse",
      "calorie_translator",
      "daily_active_goal",
      "daily_miles",
      "speed_roast",
      "yearly_goal",
      "ytd_counter",
    ]);
    expect(result.proLockedModules).toContain("ai_title_sprucer");
    expect(result.proLockedModules).toContain("elevation_reality_check");
    expect(result.proLockedModules).toContain("custom_signoff");
    expect(result.proLockedModules).toHaveLength(8);
    expect(result.description).toContain(activity.existingDescription ?? "");
    expect(result.description).not.toContain(DEFAULT_PRO_PROFILE.customFooter ?? "");
  });

  it("applies all enabled Pro modules and keeps watermark on by default until opted out", () => {
    const activity = getPreset("hilly-tempo-run");
    const defaultPro = spruceActivity({
      activity,
      profile: {
        ...DEFAULT_PRO_PROFILE,
        titleMode: "prefix",
        protectCustomTitles: false,
        customFooter: "Onward and upward.",
      },
      plan: "pro",
    });

    expect(defaultPro.watermarkApplied).toBe(true);
    expect(defaultPro.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(defaultPro.proLockedModules).toEqual([]);
    expect(defaultPro.modulesApplied).toHaveLength(15);
    expect(defaultPro.description).toContain("Onward and upward.");
    expect(defaultPro.description.endsWith(`\n\n—\n${FREE_WATERMARK_TEXT}`)).toBe(true);

    const result = spruceActivity({
      activity,
      profile: {
        ...DEFAULT_PRO_PROFILE,
        titleMode: "prefix",
        protectCustomTitles: false,
        customFooter: "Onward and upward.",
        showWatermark: false,
      },
      plan: "pro",
    });

    expect(result.watermarkApplied).toBe(false);
    expect(result.watermarkText).toBeNull();
    expect(result.proLockedModules).toEqual([]);
    expect(result.modulesApplied).toHaveLength(15);
    expect(result.description).not.toContain(FREE_WATERMARK_TEXT);
    expect(result.description.endsWith("Onward and upward.")).toBe(true);
    expect(result.description.split("Onward and upward.")).toHaveLength(2);
    expect(result.title).toContain(activity.name);
    expect(result.title).not.toBe(activity.name);
  });

  it("skips sprucing when profile is disabled or sport filter does not match", () => {
    const activity = getPreset("slow-coffee-spin");
    const disabled = spruceActivity({
      activity,
      profile: { ...DEFAULT_FREE_PROFILE, enabled: false },
      plan: "free",
    });
    expect(disabled.modulesApplied).toEqual([]);
    expect(disabled.watermarkApplied).toBe(false);
    expect(disabled.title).toBe(activity.name);

    const filteredOut = spruceActivity({
      activity,
      profile: { ...DEFAULT_FREE_PROFILE, sportFilters: ["Run"] },
      plan: "free",
    });
    expect(filteredOut.modulesApplied).toEqual([]);
    expect(filteredOut.watermarkApplied).toBe(false);
  });

  it("matches sport filters ignoring whitespace, underscores, hyphens, and case", () => {
    const trailActivity: ActivityInput = {
      ...getPreset("hilly-tempo-run"),
      sportType: "Trail Run",
    };
    for (const filter of ["TrailRun", "trail_run", "trail-run", "  trail  run  "]) {
      const res = spruceActivity({
        activity: trailActivity,
        profile: { ...DEFAULT_FREE_PROFILE, sportFilters: [filter] },
        plan: "free",
      });
      expect(res.modulesApplied.length).toBeGreaterThan(0);
    }
  });
});

describe("speed roast & tones", () => {
  it("triggers the potato roast line on slow-coffee-spin across all 5 tones", () => {
    const slowRide = getPreset("slow-coffee-spin");
    const tones: SpruceTone[] = ["roast", "hype", "dry_wit", "wholesome", "chaotic"];
    const lines = tones.map((tone) =>
      getSpeedRoastLine(slowRide.maxSpeedMps, tone, "imperial"),
    );

    for (const line of lines) {
      expect(line.toLowerCase()).toContain("potato");
      expect(line).toContain("mph");
      expect(line.length).toBeGreaterThan(30);
    }
    expect(new Set(lines).size).toBe(5);

    const result = spruceActivity({
      activity: slowRide,
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    expect(result.description).toContain(
      "8.1 mph max: you were literally slower than a potato rolling downhill.",
    );
  });

  it("supports metric speed tiers all the way above 56 kph", () => {
    const warp = getSpeedRoastLine(18.0, "chaotic", "metric");
    expect(warp).toContain("kph");
    expect(warp).toContain("sound barrier");

    const slowMetric = getSpeedRoastLine(3.6, "dry_wit", "metric");
    expect(slowMetric.toLowerCase()).toContain("potato");
    expect(slowMetric).toContain("kph");
  });

  it("ships 75+ unique benchmarks with accurate multiplier math", () => {
    expect(SPEED_BENCHMARK_COUNT).toBeGreaterThanOrEqual(75);
    expect(SPEED_BENCHMARKS).toHaveLength(SPEED_BENCHMARK_COUNT);

    const ids = SPEED_BENCHMARKS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id.trim()).toBe(id);
    }

    const aardvark = SPEED_BENCHMARKS.find((b) => b.id === "aardvark");
    expect(aardvark?.topSpeedMph).toBe(25);
    expect(aardvark?.article).toBe("an");

    const potato = SPEED_BENCHMARKS.find((b) => b.id === "potato_rolling_downhill");
    expect(potato?.topSpeedMph).toBe(9.0);
    expect(potato?.category).toBe("produce");

    // 3.6 m/s ≈ 8.05 mph -> 25 / 8.05297 ≈ 3.1x slower than an aardvark
    const details = getSpeedComparisonDetails(3.6, "imperial", 1);
    expect(details.benchmark.id).toBe("aardvark");
    expect(details.comparisonPhrase).toBe("3.1x slower than an aardvark");

    const seededRoast = getSpeedRoastLine(3.6, "roast", "imperial", 1);
    expect(seededRoast).toContain("3.1x slower than an aardvark");
    expect(seededRoast).toContain("8.1 mph");

    // Seed rotation should deterministically return varied benchmarks
    const rotated = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      rotated.add(getSpeedComparisonDetails(3.6, "imperial", seed).benchmark.id);
    }
    expect(rotated.size).toBeGreaterThanOrEqual(15);

    // Ensure spruceActivity forwards roastVariantSeed
    const slowRide = getPreset("slow-coffee-spin");
    const spruced = spruceActivity({
      activity: { ...slowRide, roastVariantSeed: 1 },
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    expect(spruced.description).toContain("3.1x slower than an aardvark");

    // Verify faster-than comparison math against giant tortoise (0.2 mph)
    const tortoiseIndex = SPEED_BENCHMARKS.findIndex((b) => b.id === "giant_tortoise");
    expect(tortoiseIndex).toBeGreaterThanOrEqual(0);
    let tortoiseLine = "";
    for (let seed = 0; seed < SPEED_BENCHMARK_COUNT; seed++) {
      const check = getSpeedComparisonDetails(3.6, "imperial", seed);
      if (check.benchmark.id === "giant_tortoise") {
        tortoiseLine = check.comparisonPhrase;
        break;
      }
    }
    expect(tortoiseLine).toContain("faster than a giant tortoise");
  });

  it("supports SpeedComparisonMode 'roast' vs pure 'animal' mode with aardvark reachable", () => {
    expect(SpeedComparisonModeSchema.parse("roast")).toBe("roast");
    expect(SpeedComparisonModeSchema.parse("animal")).toBe("animal");
    expect(() => SpeedComparisonModeSchema.parse("produce")).toThrow();

    const animals = SPEED_BENCHMARKS.filter((b) => b.category === "animal");
    expect(animals.length).toBeGreaterThanOrEqual(60);

    // Every single seed in animal mode must strictly pick category === "animal"
    const seenIds = new Set<string>();
    const nonAnimalIds = new Set(
      SPEED_BENCHMARKS.filter((b) => b.category !== "animal").map((b) => b.id),
    );
    for (let seed = 0; seed < 120; seed++) {
      const details = getSpeedComparisonDetails(3.6, "imperial", seed, "animal");
      expect(details.benchmark.category).toBe("animal");
      expect(nonAnimalIds.has(details.benchmark.id)).toBe(false);
      seenIds.add(details.benchmark.id);
    }
    expect(seenIds.has("aardvark")).toBe(true);
    expect(seenIds.has("potato_rolling_downhill")).toBe(false);

    // Unseeded animal mode on slow-coffee-spin (8.1 mph) returns aardvark multiplier + quip
    const slowRide = getPreset("slow-coffee-spin");
    const animalLine = getSpeedRoastLine(slowRide.maxSpeedMps, "roast", "imperial", undefined, "animal");
    expect(animalLine).toContain("8.1 mph max: 3.1x slower than an aardvark.");
    expect(animalLine).toMatch(/\d+(?:\.\d+)?x (?:slower|faster) than/);
    expect(animalLine.length).toBeGreaterThan(45);

    // Ensure spruceActivity reads options: { mode: "animal" } vs { mode: "roast" }
    const roastRes = spruceActivity({
      activity: slowRide,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        modules: DEFAULT_FREE_PROFILE.modules.map((m) =>
          m.id === "speed_roast" ? { ...m, options: { mode: "roast" } } : m,
        ),
      },
      plan: "free",
    });
    const animalRes = spruceActivity({
      activity: slowRide,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        modules: DEFAULT_FREE_PROFILE.modules.map((m) =>
          m.id === "speed_roast" ? { ...m, options: { mode: "animal" } } : m,
        ),
      },
      plan: "free",
    });

    const roastText = roastRes.sections.find((s) => s.moduleId === "speed_roast")?.text ?? "";
    const animalText = animalRes.sections.find((s) => s.moduleId === "speed_roast")?.text ?? "";
    expect(roastText).toContain("8.1 mph max:");
    expect(roastText.toLowerCase()).toContain("potato");
    expect(animalText).toContain("8.1 mph max: 3.1x slower than an aardvark.");
    expect(animalText).toContain("x slower than");
  });
});

describe("free goal & YTD modules", () => {
  it("runs daily_active_goal in both distance and minutes modes", () => {
    const slowRide = getPreset("slow-coffee-spin"); // 3.3 mi + 1.5 mi earlier = 4.8 mi (96% of 5 mi)
    const distanceRes = spruceActivity({
      activity: slowRide,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        goals: { ...DEFAULT_GOALS, dailyActiveMode: "distance" },
      },
      plan: "free",
    });
    const distanceSection = distanceRes.sections.find(
      (s) => s.moduleId === "daily_active_goal",
    );
    expect(distanceSection?.text).toBe("🎯 Daily goal: 4.8 / 5.0 mi (96%)");

    // Minutes mode: 24 earlier + 33 moving = 57 min vs 45 min target (>= 100%)
    const minutesRes = spruceActivity({
      activity: slowRide,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        goals: {
          ...DEFAULT_GOALS,
          dailyActiveMode: "minutes",
          dailyMinutesTarget: 45,
        },
      },
      plan: "free",
    });
    const minutesSection = minutesRes.sections.find(
      (s) => s.moduleId === "daily_active_goal",
    );
    expect(minutesSection?.text).toBe("🎯 Daily goal: 57 / 45 min (127% ✓)");
  });

  it("runs yearly_goal with Unicode progress bar and signed day pace delta", () => {
    const slowRide = getPreset("slow-coffee-spin"); // 642 / 1,200 mi on Apr 12 (+93d pace)
    const aheadRes = spruceActivity({
      activity: slowRide,
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    const aheadText =
      aheadRes.sections.find((s) => s.moduleId === "yearly_goal")?.text ?? "";
    expect(aheadText).toBe(
      "🏁 2026 goal: ▓▓▓▓▓░░░░░ 54% (642 / 1,200 mi · +93d pace) · +57 mi vs last year",
    );

    // Behind pace check with a huge yearly goal
    const behindRes = spruceActivity({
      activity: slowRide,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        goals: {
          ...DEFAULT_GOALS,
          yearlyDistanceTargetMeters: 16_093_440, // 10,000 mi
        },
      },
      plan: "free",
    });
    const behindText =
      behindRes.sections.find((s) => s.moduleId === "yearly_goal")?.text ?? "";
    expect(behindText).toMatch(/-\d+d pace\)/);
  });

  it("runs ytd_counter in imperial and metric units and omits absent fields", () => {
    const slowRide = getPreset("slow-coffee-spin");
    const imperial = spruceActivity({
      activity: slowRide,
      profile: { ...DEFAULT_FREE_PROFILE, unitSystem: "imperial" },
      plan: "free",
    });
    const imperialText =
      imperial.sections.find((s) => s.moduleId === "ytd_counter")?.text ?? "";
    expect(imperialText).toBe(
      "📅 YTD: 642 mi · #84 of 2026 · 28,451 ft · 72h · MTD 72 mi · +57 mi vs last year",
    );

    const metric = spruceActivity({
      activity: slowRide,
      profile: { ...DEFAULT_FREE_PROFILE, unitSystem: "metric" },
      plan: "free",
    });
    const metricText =
      metric.sections.find((s) => s.moduleId === "ytd_counter")?.text ?? "";
    expect(metricText).toContain("YTD: 1,033 km · #84 of 2026 · ");
    expect(metricText).toContain("m");

    const minimal = spruceActivity({
      activity: {
        ...slowRide,
        ytdActivityCount: undefined,
        ytdElevationGainMeters: undefined,
        ytdMinutes: undefined,
        mtdDistanceMeters: undefined,
        lastYearSameDayDistanceMeters: undefined,
        lastYearYtdDistanceMeters: undefined,
      },
      profile: { ...DEFAULT_FREE_PROFILE, unitSystem: "imperial" },
      plan: "free",
    });
    const minimalText =
      minimal.sections.find((s) => s.moduleId === "ytd_counter")?.text ?? "";
    expect(minimalText).toBe("📅 YTD: 642 mi");
  });

  it("renders crisp 1-line copy across all remaining spruce modules", () => {
    const run = getPreset("hilly-tempo-run");
    const proRes = spruceActivity({
      activity: run,
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    const get = (id: string) => proRes.sections.find((s) => s.moduleId === id)?.text ?? "";

    expect(get("daily_miles")).toBe("📍 Today: 6.5 mi");
    expect(get("streak_and_ytd")).toBe(
      "⚡ 14-day streak · 430 / 1,000 mi (43%) · +40 mi vs last year",
    );
    expect(get("effort_verdict")).toBe(
      "🫀 168 bpm avg · 96% moving · Full send · 44m run / 4m walk / 2m paused · 2 stops",
    );
    expect(get("gear_nudge")).toBe("👟 Pegasus 41: 342 mi");
    expect(get("bible_verse")).toMatch(/^📖 ".+" \(.+\)$/);
    expect(get("daily_wisdom_packs")).toMatch(/^💡 ".+" \(.+\)$/);
    expect(get("calorie_translator")).toBe("🔥 ~740 kcal (2.8 glazed donuts)");
    expect(get("elevation_reality_check")).toBe(
      "⛰️ 938 ft climbed (~0.8x Empire State) · 22m climb / 18m descent · Peaks: Mount Tam, Ridge Peak",
    );
    expect(get("weather_excuse")).toBe(
      "☀️ 🌡️ 70 F · sunny · 💨 9 mph wind (gusts 16 mph) · 42% headwind · AQI 68 · UV 7",
    );

    const slow = getPreset("slow-coffee-spin");
    const slowRes = spruceActivity({
      activity: slow,
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(slowRes.sections.find((s) => s.moduleId === "daily_miles")?.text).toBe(
      "📍 Today: 4.8 mi (+3.3 mi)",
    );

    const rainy = getPreset("rainy-commute");
    const rainyRes = spruceActivity({
      activity: rainy,
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(rainyRes.sections.find((s) => s.moduleId === "weather_excuse")?.text).toContain(
      "(bonus grit)",
    );
  });
});

describe("billing entitlements", () => {
  const now = new Date("2026-04-12T12:00:00Z");

  it("grants Pro during an active 28-day no-card free trial", () => {
    const trialEndsAt = new Date(now.getTime() + TRIAL_DURATION_DAYS * 86_400_000);
    const entitlement = computeEntitlement({
      plan: "free",
      subscriptionStatus: "trialing",
      trialEndsAt,
      now,
    });
    expect(entitlement.effectivePlan).toBe("pro");
    expect(entitlement.isTrialing).toBe(true);
    expect(entitlement.trialDaysRemaining).toBe(28);
    expect(entitlement.trialDurationDays).toBe(28);
    expect(entitlement.priceUsdPerYear).toBe(PRO_ANNUAL_PRICE_USD);
    expect(entitlement.cardRequiredForTrial).toBe(false);

    // Partial day remaining rounds up to minimum 1 day
    const lastHour = computeEntitlement({
      plan: "free",
      subscriptionStatus: "trialing",
      trialEndsAt: new Date(now.getTime() + 60 * 60 * 1000),
      now,
    });
    expect(lastHour.effectivePlan).toBe("pro");
    expect(lastHour.isTrialing).toBe(true);
    expect(lastHour.trialDaysRemaining).toBe(1);
  });

  it("falls back to Free when trial is expired or canceled", () => {
    const expired = computeEntitlement({
      plan: "pro",
      subscriptionStatus: "trialing",
      trialEndsAt: new Date(now.getTime() - 1000),
      now,
    });
    expect(expired.effectivePlan).toBe("free");
    expect(expired.isTrialing).toBe(false);
    expect(expired.trialDaysRemaining).toBe(0);

    const canceled = computeEntitlement({
      plan: "free",
      subscriptionStatus: "canceled",
      trialEndsAt: new Date(now.getTime() + 10 * 86_400_000),
      now,
    });
    expect(canceled.effectivePlan).toBe("free");
    expect(canceled.isTrialing).toBe(false);
    expect(canceled.trialDaysRemaining).toBe(0);
  });

  it("grants Pro for active paid subscriptions without trialing flag", () => {
    const paid = computeEntitlement({
      plan: "pro",
      subscriptionStatus: "active",
      trialEndsAt: new Date(now.getTime() + 10 * 86_400_000),
      now,
    });
    expect(paid.effectivePlan).toBe("pro");
    expect(paid.isTrialing).toBe(false);
    expect(paid.trialDaysRemaining).toBe(0);

    const legacyPro = computeEntitlement({
      plan: "pro",
      subscriptionStatus: "free",
      now,
    });
    expect(legacyPro.effectivePlan).toBe("pro");
    expect(legacyPro.isTrialing).toBe(false);
  });
});

describe("deterministic daily selections", () => {
  it("returns the exact same Bible verse for the same calendar date", () => {
    const morning = getDailyBibleVerse("2026-06-14T06:00:00Z");
    const night = getDailyBibleVerse("2026-06-14T23:59:59Z");
    const nextDay = getDailyBibleVerse("2026-06-15T06:00:00Z");
    expect(morning).toEqual(night);
    expect(morning.reference).not.toBe(nextDay.reference);
  });

  it("selects wisdom pack entries deterministically and respects pack option", () => {
    const a = getDailyWisdom("2026-04-15T08:00:00Z", "stoic");
    const b = getDailyWisdom("2026-04-15T22:00:00Z", "stoic");
    const dad = getDailyWisdom("2026-04-15T08:00:00Z", "dad_jokes");
    expect(a).toEqual(b);
    expect(a.pack).toBe("stoic");
    expect(dad.pack).toBe("dad_jokes");
  });
});

describe("unit systems & title modes", () => {
  it("switches units between imperial and metric", () => {
    const ride = getPreset("rainy-commute");
    const imperial = spruceActivity({
      activity: ride,
      profile: { ...DEFAULT_PRO_PROFILE, unitSystem: "imperial" },
      plan: "pro",
    });
    const metric = spruceActivity({
      activity: ride,
      profile: { ...DEFAULT_PRO_PROFILE, unitSystem: "metric" },
      plan: "pro",
    });

    expect(imperial.description).toContain("mi");
    expect(imperial.description).toContain("ft");
    expect(imperial.description).toContain("mph");
    expect(imperial.description).toContain("F ·");

    expect(metric.description).toContain("km");
    expect(metric.description).toContain("kph");
    expect(metric.description).toContain("C ·");
  });

  it("respects keep, prefix, and replace title modes on Pro", () => {
    const ride = getPreset("slow-coffee-spin");
    const base: SpruceProfile = { ...DEFAULT_PRO_PROFILE, protectCustomTitles: false };

    const kept = spruceActivity({
      activity: ride,
      profile: { ...base, titleMode: "keep" },
      plan: "pro",
    });
    expect(kept.title).toBe(ride.name);

    const prefixed = spruceActivity({
      activity: ride,
      profile: { ...base, titleMode: "prefix" },
      plan: "pro",
    });
    expect(prefixed.title).toContain(`| ${ride.name}`);
    expect(prefixed.title.toLowerCase()).toContain("potato");

    const replaced = spruceActivity({
      activity: ride,
      profile: { ...base, titleMode: "replace" },
      plan: "pro",
    });
    expect(replaced.title).not.toBe(ride.name);
    expect(replaced.title.toLowerCase()).toContain("potato");
  });
});

describe("protectCustomTitles & isDefaultStravaTitle", () => {
  it("recognizes default Strava titles and bare sport names", () => {
    expect(isDefaultStravaTitle("Morning Run")).toBe(true);
    expect(isDefaultStravaTitle("Early Morning Trail Run")).toBe(true);
    expect(isDefaultStravaTitle("Lunch Ride")).toBe(true);
    expect(isDefaultStravaTitle("Midday Gravel Ride")).toBe(true);
    expect(isDefaultStravaTitle("Afternoon Mountain Bike Ride")).toBe(true);
    expect(isDefaultStravaTitle("Evening E-Mountain Bike Ride")).toBe(true);
    expect(isDefaultStravaTitle("Night Walk")).toBe(true);
    expect(isDefaultStravaTitle("  morning   hike  ")).toBe(true);
    expect(isDefaultStravaTitle("Virtual Ride")).toBe(true);
    expect(isDefaultStravaTitle("Weight Training")).toBe(true);
    expect(isDefaultStravaTitle("Alpine Ski")).toBe(true);
    expect(isDefaultStravaTitle("Commute")).toBe(true);
    expect(isDefaultStravaTitle("Morning Stand Up Paddling", "StandUpPaddling")).toBe(true);

    expect(isDefaultStravaTitle("Morning Coffee Spin")).toBe(false);
    expect(isDefaultStravaTitle("Lunch Tempo Run")).toBe(false);
    expect(isDefaultStravaTitle("Evening Commute Home")).toBe(false);
    expect(isDefaultStravaTitle("Saturday Century")).toBe(false);
    expect(isDefaultStravaTitle("Morning Ride with Alex")).toBe(false);
    expect(isDefaultStravaTitle("")).toBe(false);
  });

  it("protects custom titles by default and still spruces default Strava titles", () => {
    expect(DEFAULT_FREE_PROFILE.protectCustomTitles).toBe(true);
    expect(DEFAULT_PRO_PROFILE.protectCustomTitles).toBe(true);

    const customRide = getPreset("slow-coffee-spin"); // "Morning Coffee Spin"
    const protectedRes = spruceActivity({
      activity: customRide,
      profile: { ...DEFAULT_PRO_PROFILE, titleMode: "replace", protectCustomTitles: undefined },
      plan: "pro",
    });
    expect(protectedRes.title).toBe("Morning Coffee Spin");
    expect(protectedRes.modulesApplied).not.toContain("ai_title_sprucer");
    expect(protectedRes.sections.find((s) => s.moduleId === "ai_title_sprucer")).toBeUndefined();

    const defaultRide: ActivityInput = { ...customRide, name: "Morning Ride" };
    const sprucedDefault = spruceActivity({
      activity: defaultRide,
      profile: { ...DEFAULT_PRO_PROFILE, titleMode: "prefix" },
      plan: "pro",
    });
    expect(sprucedDefault.title).toContain("| Morning Ride");
    expect(sprucedDefault.modulesApplied).toContain("ai_title_sprucer");
    expect(sprucedDefault.sections.find((s) => s.moduleId === "ai_title_sprucer")?.text).toBe(
      sprucedDefault.title,
    );
  });
});

describe("weather & headwind helper", () => {
  it("preserves legacy weather copy when only tempC, windKph, and condition exist", () => {
    const run = getPreset("hilly-tempo-run");
    const res = spruceActivity({
      activity: {
        ...run,
        weather: { tempC: 21, windKph: 14, condition: "sunny" },
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(res.sections.find((s) => s.moduleId === "weather_excuse")?.text).toBe(
      "☀️ 🌡️ 70 F · sunny · 💨 9 mph wind",
    );
  });

  it("renders feels-like, gusts, headwind %, AQI, UV, and daylight/sunset notes", () => {
    const commute = getPreset("rainy-commute");
    const res = spruceActivity({
      activity: commute,
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    const text = res.sections.find((s) => s.moduleId === "weather_excuse")?.text ?? "";
    expect(text).toContain("48 F · feels like 41 F");
    expect(text).toContain("gusts 27 mph");
    expect(text).toContain("68% headwind");
    expect(text).toContain("beat sunset by 14m");
    expect(text).toContain("(bonus grit)");

    const nightRes = spruceActivity({
      activity: {
        ...commute,
        weather: {
          tempC: 12,
          feelsLikeC: 11, // < 3 C diff -> omitted
          windKph: 10,
          windGustKph: 15, // < 8 kph diff -> omitted
          aqi: 40, // <= 50 -> omitted
          uvIndex: 0, // < 6 -> omitted
          isDaylight: false,
          condition: "clear",
        },
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(nightRes.sections.find((s) => s.moduleId === "weather_excuse")?.text).toBe(
      "☀️ 🌡️ 54 F · clear · 💨 6 mph wind · after dark",
    );
  });

  it("computes headwind percentage from latlng streams and ignores < 10m segments", () => {
    // Traveling straight North (bearing 0 deg) along lon -122.4
    const northbound: Array<[number, number]> = [
      [37.7000, -122.4],
      [37.7010, -122.4], // ~111 m north
      [37.7020, -122.4], // ~111 m north
    ];
    expect(computeHeadwindPercent(northbound, 0)).toBe(100); // wind from North -> pure headwind
    expect(computeHeadwindPercent(northbound, 180)).toBe(0); // wind from South -> pure tailwind
    expect(computeHeadwindPercent(northbound, 90)).toBe(0); // pure crosswind

    // Out-and-back: half north, half south with wind from North -> 50%
    const outAndBack: Array<[number, number]> = [
      [37.7000, -122.4],
      [37.7020, -122.4],
      [37.7000, -122.4],
    ];
    expect(computeHeadwindPercent(outAndBack, 0)).toBe(50);

    // Too few points or < 10m jitter -> undefined
    expect(computeHeadwindPercent([[37.7, -122.4]], 0)).toBeUndefined();
    expect(
      computeHeadwindPercent(
        [
          [37.70000, -122.4],
          [37.70002, -122.4], // ~2.2 m
        ],
        0,
      ),
    ).toBeUndefined();
  });

  it("accumulates 1 Hz GPS points (~4.5m apart) using an anchor coordinate", () => {
    // ~0.0000405 deg latitude ≈ 4.5 m per 1s tick (runner pace)
    const points: Array<[number, number]> = Array.from({ length: 20 }, (_, i) => [
      37.7 + i * 0.0000405,
      -122.4,
    ]);
    expect(computeHeadwindPercent(points, 0)).toBe(100);
    expect(computeHeadwindPercent(points, 180)).toBe(0);
  });

  it("omits empty weather condition and handles daylight edge cases", () => {
    const commute = getPreset("rainy-commute"); // start 17:45Z, elapsed 46m -> end 18:31Z
    const emptyCondRes = spruceActivity({
      activity: {
        ...commute,
        weather: {
          tempC: 10,
          windKph: 10,
          condition: "   ",
          goldenHourMinutes: 0.4, // rounds to 0 -> omitted
          isDaylight: true,
        },
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(emptyCondRes.sections.find((s) => s.moduleId === "weather_excuse")?.text).toBe(
      "🌤️ 🌡️ 50 F · 💨 6 mph wind",
    );

    const pastSunsetRes = spruceActivity({
      activity: {
        ...commute,
        weather: {
          tempC: 10,
          windKph: 10,
          condition: "clear",
          sunsetIso: "2026-04-18T18:20:00Z", // ended 11m after sunset
          sunriseIso: "2026-04-18T13:00:00Z",
          goldenHourMinutes: 11,
          isDaylight: true,
        },
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(pastSunsetRes.sections.find((s) => s.moduleId === "weather_excuse")?.text).toContain(
      "11m past sunset",
    );

    const preSunriseRes = spruceActivity({
      activity: {
        ...commute,
        startDateIso: "2026-04-18T12:45:00Z",
        weather: {
          tempC: 10,
          windKph: 10,
          condition: "clear",
          sunriseIso: "2026-04-18T13:00:00Z", // started 15m before sunrise
          sunsetIso: "2026-04-18T19:00:00Z",
          goldenHourMinutes: 15,
          isDaylight: true,
        },
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(preSunriseRes.sections.find((s) => s.moduleId === "weather_excuse")?.text).toContain(
      "golden hour (15m)",
    );
  });
});

describe("terrain splits & pacing breakdown helpers", () => {
  it("validates TerrainSplitsSchema and PacingBreakdownSchema", () => {
    expect(() =>
      TerrainSplitsSchema.parse({
        climbTimeSeconds: 600,
        descentTimeSeconds: 400,
        flatTimeSeconds: 200,
        peaksCrossed: ["Mount Tam"],
      }),
    ).not.toThrow();

    expect(() =>
      PacingBreakdownSchema.parse({
        runTimeSeconds: 1800,
        walkTimeSeconds: 120,
        pausedTimeSeconds: 60,
        movingPercent: 97,
        stopCount: 2,
      }),
    ).not.toThrow();
  });

  it("computes climb/descent/flat splits from elevation/distance/time streams", () => {
    // 10s intervals, 30m per interval: 5 climb steps (+5%), 5 flat steps (0%), 5 descent steps (-5%)
    const time: number[] = [];
    const distance: number[] = [];
    const altitude: number[] = [];
    let t = 0;
    let d = 0;
    let a = 100;
    time.push(t);
    distance.push(d);
    altitude.push(a);

    for (let i = 0; i < 10; i++) {
      t += 10;
      d += 30;
      a += 1.5; // +5% grade
      time.push(t);
      distance.push(d);
      altitude.push(a);
    }
    for (let i = 0; i < 10; i++) {
      t += 10;
      d += 30;
      time.push(t);
      distance.push(d);
      altitude.push(a);
    }
    for (let i = 0; i < 10; i++) {
      t += 10;
      d += 30;
      a -= 1.5; // -5% grade
      time.push(t);
      distance.push(d);
      altitude.push(a);
    }

    const splits = computeTerrainSplitsFromStreams({ time, altitude, distance });
    expect(splits).toBeDefined();
    expect(splits!.climbTimeSeconds).toBeGreaterThanOrEqual(80);
    expect(splits!.descentTimeSeconds).toBeGreaterThanOrEqual(80);
    expect(splits!.flatTimeSeconds).toBeGreaterThanOrEqual(80);
    expect(
      splits!.climbTimeSeconds + splits!.descentTimeSeconds + splits!.flatTimeSeconds,
    ).toBe(300);

    expect(computeTerrainSplitsFromStreams({ time: [0], altitude: [0], distance: [0] })).toBeUndefined();
    expect(computeTerrainSplitsFromStreams({ time: [0, 10] })).toBeUndefined();
  });

  it("computes pacing breakdown with run/walk/paused split and stop count >= 5s", () => {
    // 10s samples: 3 running (3.5 m/s), 2 walking (1.3 m/s), 1 short pause (3s), 1 running, 2 paused (10s each = 1 stop), 2 running
    const time = [0, 10, 20, 30, 40, 50, 53, 63, 73, 83, 93, 103];
    const velocity_smooth = [3.5, 3.5, 3.5, 3.5, 1.3, 1.3, 0.1, 3.5, 0.0, 0.0, 3.5, 3.5];
    const moving = [true, true, true, true, true, true, false, true, false, false, true, true];

    const foot = computePacingBreakdownFromStreams({ time, velocity_smooth, moving }, "Run");
    expect(foot).toBeDefined();
    expect(foot!.runTimeSeconds).toBe(60); // 10+10+10 + 10 + 10+10
    expect(foot!.walkTimeSeconds).toBe(20); // 10+10
    expect(foot!.pausedTimeSeconds).toBe(23); // 3 + 10+10
    expect(foot!.stopCount).toBe(1); // only the 20s pause >= 5s
    expect(foot!.movingPercent).toBe(78);

    // Non-foot sport keeps all active time in runTimeSeconds and walkTimeSeconds = 0
    const ride = computePacingBreakdownFromStreams({ time, velocity_smooth, moving }, "Ride");
    expect(ride!.walkTimeSeconds).toBe(0);
    expect(ride!.runTimeSeconds).toBe(80);
    expect(ride!.pausedTimeSeconds).toBe(23);
    expect(ride!.stopCount).toBe(1);

    expect(computePacingBreakdownFromStreams({ time: [0, 10] }, "Run")).toBeUndefined();
  });

  it("preserves legacy effort_verdict and elevation_reality_check when breakdowns are absent", () => {
    const run = getPreset("hilly-tempo-run");
    const res = spruceActivity({
      activity: {
        ...run,
        terrainSplits: undefined,
        pacingBreakdown: undefined,
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    expect(res.sections.find((s) => s.moduleId === "effort_verdict")?.text).toBe(
      "🫀 168 bpm avg · 96% moving · Full send",
    );
    expect(res.sections.find((s) => s.moduleId === "elevation_reality_check")?.text).toBe(
      "⛰️ 938 ft climbed (~0.8x Empire State)",
    );
  });

  it("omits '0s run' on pure walk/hike and rounds durations cleanly at hour boundaries", () => {
    const walk = getPreset("hilly-tempo-run");
    const pureWalk = spruceActivity({
      activity: {
        ...walk,
        pacingBreakdown: {
          runTimeSeconds: 0,
          walkTimeSeconds: 3_580, // rounds to 60m -> "1h"
          pausedTimeSeconds: 7_180, // rounds to 120m -> "2h"
          movingPercent: 33,
          stopCount: 1,
        },
      },
      profile: DEFAULT_PRO_PROFILE,
      plan: "pro",
    });
    const text = pureWalk.sections.find((s) => s.moduleId === "effort_verdict")?.text ?? "";
    expect(text).not.toContain("0s run");
    expect(text).toContain("1h walk / 2h paused · 1 stop");
  });
});

describe("goal tracking depth", () => {
  it("renders monthly goals, yearly time/vert targets, race countdown, beat-last-year, and streak rest days", () => {
    const run = getPreset("hilly-tempo-run"); // 2026-04-15, YTD 430 mi, MTD 58 mi, lastYear 390 mi
    const res = spruceActivity({
      activity: run,
      profile: {
        ...DEFAULT_PRO_PROFILE,
        goals: {
          ...DEFAULT_GOALS,
          yearlyDistanceTargetMeters: 1_609_344, // 1,000 mi
          monthlyDistanceTargetMeters: 160_934, // 100 mi
          monthlyMinutesTarget: 600, // 10h
          monthlyElevationTargetMeters: 3_048, // 10,000 ft
          yearlyMinutesTarget: 6_000, // 100h
          yearlyElevationTargetMeters: 30_480, // 100,000 ft
          raceName: "Bay Marathon",
          raceDateIso: "2026-05-13T00:00:00Z", // 28 days (4 wks) out
          raceTargetDistanceMeters: 804_672, // 500 mi build -> 70 mi left -> 17.5 mi/wk
          streakRestDaysPerWeek: 2,
          beatLastYearEnabled: true,
        },
      },
      plan: "pro",
    });

    const yearly = res.sections.find((s) => s.moduleId === "yearly_goal")?.text ?? "";
    expect(yearly).toContain("Month: 58 / 100 mi (58%)");
    expect(yearly).toContain("Month time: 6h 50m / 10h (68%)");
    expect(yearly).toContain("Month vert:");
    expect(yearly).toContain("Year time: 53h / 100h (53%)");
    expect(yearly).toContain("Year vert:");
    expect(yearly).toContain("+40 mi vs last year");
    expect(yearly).toContain("Bay Marathon in 28d (17.5 mi/wk)");

    const streak = res.sections.find((s) => s.moduleId === "streak_and_ytd")?.text ?? "";
    expect(streak).toContain("14-day streak (1/2 rest used)");
    expect(streak).toContain("+40 mi vs last year");
    expect(streak).toContain("Bay Marathon in 28d (17.5 mi/wk)");

    const ytd = res.sections.find((s) => s.moduleId === "ytd_counter")?.text ?? "";
    expect(ytd).toContain("MTD 58 / 100 mi (58%)");
    expect(ytd).toContain("53h");
    expect(ytd).toContain("+40 mi vs last year");
  });

  it("hides beat-last-year when beatLastYearEnabled is false", () => {
    const run = getPreset("hilly-tempo-run");
    const res = spruceActivity({
      activity: run,
      profile: {
        ...DEFAULT_PRO_PROFILE,
        goals: { ...DEFAULT_GOALS, beatLastYearEnabled: false },
      },
      plan: "pro",
    });
    expect(res.sections.find((s) => s.moduleId === "yearly_goal")?.text).not.toContain(
      "vs last year",
    );
    expect(res.sections.find((s) => s.moduleId === "ytd_counter")?.text).not.toContain(
      "vs last year",
    );
  });

  it("reports 'even with last year' for imperial diffs under half a mile", () => {
    const run = getPreset("hilly-tempo-run");
    const baseYtd = 100_000;
    const withinHalfMile = spruceActivity({
      activity: {
        ...run,
        ytdDistanceMeters: baseYtd,
        lastYearSameDayDistanceMeters: baseYtd - 500, // ~0.31 mi diff (< 0.5 mi)
      },
      profile: { ...DEFAULT_PRO_PROFILE, unitSystem: "imperial" },
      plan: "pro",
    });
    expect(withinHalfMile.sections.find((s) => s.moduleId === "ytd_counter")?.text).toContain(
      "even with last year",
    );

    const overHalfMile = spruceActivity({
      activity: {
        ...run,
        ytdDistanceMeters: baseYtd,
        lastYearSameDayDistanceMeters: baseYtd - 900, // ~0.56 mi diff (> 0.5 mi)
      },
      profile: { ...DEFAULT_PRO_PROFILE, unitSystem: "imperial" },
      plan: "pro",
    });
    expect(overHalfMile.sections.find((s) => s.moduleId === "ytd_counter")?.text).toContain(
      "+1 mi vs last year",
    );
  });
});

describe("managed description divider helpers", () => {
  it("splits and composes idempotently while preserving user prose and recognizing legacy divider", () => {
    const userNote = "Legs felt heavy after yesterday's squats.";
    const block = "Today: 5.0 mi\n\n~400 kcal";
    const composed = composeManagedDescription(userNote, block);
    expect(composed).toBe(`${userNote}${MANAGED_DIVIDER}${block}`);

    const split = splitManagedDescription(composed);
    expect(split.userProse).toBe(userNote);
    expect(split.managedBlock).toBe(block);

    // Re-composing with already composed prose does not duplicate divider or old block
    const recomposed = composeManagedDescription(composed, "Updated block");
    expect(recomposed).toBe(`${userNote}${MANAGED_DIVIDER}Updated block`);

    // Legacy divider recognized
    const legacy = `Quick spin around the park.\n\n—\n${FREE_WATERMARK_TEXT}`;
    const legacySplit = splitManagedDescription(legacy);
    expect(legacySplit.userProse).toBe("Quick spin around the park.");
    expect(legacySplit.managedBlock).toBe(FREE_WATERMARK_TEXT);

    // Empty prose prefixes the managed divider so re-sprucing stays idempotent
    expect(composeManagedDescription("", block)).toBe(`───\n${block}`);
    expect(splitManagedDescription(composeManagedDescription("", block))).toEqual({
      userProse: "",
      managedBlock: block,
    });
    // Empty prose with Free watermark inside managed block still splits at prefix first
    const managedOnlyWithWatermark = composeManagedDescription(
      "",
      `Today: 5.0 mi\n\n—\n${FREE_WATERMARK_TEXT}`,
    );
    expect(splitManagedDescription(managedOnlyWithWatermark)).toEqual({
      userProse: "",
      managedBlock: `Today: 5.0 mi\n\n—\n${FREE_WATERMARK_TEXT}`,
    });
    // Empty managed block returns clean prose
    expect(composeManagedDescription(userNote, "")).toBe(userNote);
    // No divider
    expect(splitManagedDescription(userNote)).toEqual({
      userProse: userNote,
      managedBlock: null,
    });
  });

  it("re-sprucing an already-spruced description preserves user prose without duplicating managed text", () => {
    const activity = getPreset("century-grind");
    const first = spruceActivity({
      activity,
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    expect(first.description).toContain(activity.existingDescription ?? "");
    expect(first.description).toContain(MANAGED_DIVIDER);

    const second = spruceActivity({
      activity: { ...activity, existingDescription: first.description },
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    expect(second.description).toBe(first.description);
    expect(second.description.split(MANAGED_DIVIDER)).toHaveLength(2);
  });

  it("re-sprucing an activity with empty existingDescription is idempotent on Free and Pro plans", () => {
    const baseActivity: ActivityInput = {
      ...getPreset("hilly-tempo-run"),
      existingDescription: "",
    };

    const cases: Array<{ name: string; profile: SpruceProfile; plan: "free" | "pro" }> = [
      { name: "free", profile: DEFAULT_FREE_PROFILE, plan: "free" },
      {
        name: "pro with watermark",
        profile: { ...DEFAULT_PRO_PROFILE, showWatermark: true },
        plan: "pro",
      },
      {
        name: "pro without watermark",
        profile: { ...DEFAULT_PRO_PROFILE, showWatermark: false },
        plan: "pro",
      },
    ];

    for (const testCase of cases) {
      const first = spruceActivity({
        activity: baseActivity,
        profile: testCase.profile,
        plan: testCase.plan,
      });
      expect(first.description.startsWith("───\n"), testCase.name).toBe(true);
      expect(splitManagedDescription(first.description).userProse, testCase.name).toBe("");

      const second = spruceActivity({
        activity: { ...baseActivity, existingDescription: first.description },
        profile: testCase.profile,
        plan: testCase.plan,
      });
      expect(second.description, testCase.name).toBe(first.description);
    }
  });
});
