import { DEFAULT_GOALS } from "../data/catalog";
import { getSpeedRoastLine } from "../data/speedLadder";
import { getDailyBibleVerse, getDailyWisdom, type WisdomPackId } from "../data/verses";
import type {
  ActivityInput,
  PacingBreakdown,
  SpeedComparisonMode,
  SpruceGoals,
  SpruceModuleId,
  SpruceTone,
  UnitSystem,
} from "../types";

export const METERS_PER_MILE = 1609.344;
export const METERS_PER_KM = 1000;
export const FEET_PER_METER = 3.280839895013123;
export const KPH_TO_MPH = 0.621371192237334;

export function metersToMiles(meters: number): number {
  return meters / METERS_PER_MILE;
}

export function metersToKm(meters: number): number {
  return meters / METERS_PER_KM;
}

export function metersToFeet(meters: number): number {
  return meters * FEET_PER_METER;
}

export function cToF(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

export function formatDistance(meters: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${metersToKm(meters).toFixed(1)} km`;
  }
  return `${metersToMiles(meters).toFixed(1)} mi`;
}

export function formatElevation(meters: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${Math.round(meters).toLocaleString("en-US")} m`;
  }
  return `${Math.round(metersToFeet(meters)).toLocaleString("en-US")} ft`;
}

export function formatWind(windKph: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${Math.round(windKph)} kph`;
  }
  return `${Math.round(windKph * KPH_TO_MPH)} mph`;
}

export function formatTemp(tempC: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${Math.round(tempC)} C`;
  }
  return `${Math.round(cToF(tempC))} F`;
}

function estimateCalories(activity: ActivityInput): number {
  if (typeof activity.calories === "number" && activity.calories > 0) {
    return Math.round(activity.calories);
  }
  const sport = activity.sportType.toLowerCase();
  const miles = metersToMiles(activity.distanceMeters);
  if (sport.includes("run") || sport.includes("hike") || sport.includes("walk")) {
    return Math.max(25, Math.round(miles * 105));
  }
  // Cycling and general cardio fallback
  const hours = activity.movingTimeSeconds / 3600;
  return Math.max(25, Math.round(Math.max(hours * 480, miles * 38)));
}

const TITLE_PREFIX_BY_TONE: Record<SpruceTone, string> = {
  roast: "Questionable Pace Report",
  hype: "Main Character Miles",
  dry_wit: "Adequate Forward Motion",
  wholesome: "Grateful Miles Logged",
  chaotic: "Certified Goblin Cardio",
};

const TITLE_REPLACE_BY_TONE: Record<SpruceTone, string> = {
  roast: "Another Glorious Exercise in Overconfidence",
  hype: "Unstoppable Momentum Unlocked",
  dry_wit: "Scheduled Movement Completed Without Incident",
  wholesome: "A Really Good Day to Move",
  chaotic: "Outran My Better Judgment",
};

export interface ModuleContext {
  activity: ActivityInput;
  tone: SpruceTone;
  unitSystem: UnitSystem;
  options?: Record<string, unknown>;
  goals?: SpruceGoals;
}

const DEFAULT_STRAVA_TIME_PREFIXES = [
  "early morning",
  "morning",
  "midday",
  "lunch",
  "afternoon",
  "evening",
  "night",
];

const DEFAULT_STRAVA_SPORTS = new Set<string>([
  "run",
  "trail run",
  "virtual run",
  "ride",
  "mountain bike ride",
  "gravel ride",
  "virtual ride",
  "e-bike ride",
  "e-mountain bike ride",
  "handcycle",
  "velomobile",
  "walk",
  "hike",
  "swim",
  "workout",
  "weight training",
  "yoga",
  "crossfit",
  "hiit",
  "pilates",
  "elliptical",
  "stair stepper",
  "rock climbing",
  "inline skate",
  "skateboarding",
  "ice skate",
  "roller ski",
  "alpine ski",
  "backcountry ski",
  "nordic ski",
  "snowboard",
  "snowshoe",
  "rowing",
  "virtual row",
  "kayaking",
  "canoeing",
  "stand up paddling",
  "surfing",
  "kitesurf",
  "windsurf",
  "sail",
  "commute",
  "wheelchair",
  "golf",
  "soccer",
  "tennis",
  "pickleball",
  "racquetball",
  "squash",
  "badminton",
  "table tennis",
]);

function normalizeSportLabel(sportType: string): string {
  return sportType
    .replace(/[_]+/g, " ")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\bE Bike\b/gi, "e-bike")
    .replace(/\bE Mountain Bike\b/gi, "e-mountain bike")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isDefaultStravaTitle(name: string, sportType?: string): boolean {
  const normalized = name.replace(/\s+/g, " ").trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  let candidate = normalized;
  for (const prefix of DEFAULT_STRAVA_TIME_PREFIXES) {
    const withSpace = `${prefix} `;
    if (normalized.startsWith(withSpace)) {
      candidate = normalized.slice(withSpace.length).trim();
      break;
    }
  }

  if (DEFAULT_STRAVA_SPORTS.has(candidate)) {
    return true;
  }

  if (sportType) {
    const normalizedSport = normalizeSportLabel(sportType);
    if (normalizedSport && candidate === normalizedSport) {
      return true;
    }
  }

  return false;
}

const EARTH_RADIUS_METERS = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const HEADWIND_COSINE_THRESHOLD = 0.35;
const MIN_HEADWIND_SEGMENT_METERS = 10;

function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dPhi = (lat2 - lat1) * DEG_TO_RAD;
  const dLambda = (lon2 - lon1) * DEG_TO_RAD;
  const sinDPhi = Math.sin(dPhi / 2);
  const sinDLambda = Math.sin(dLambda / 2);
  const a = sinDPhi * sinDPhi + Math.cos(phi1) * Math.cos(phi2) * sinDLambda * sinDLambda;
  const clampedA = Math.min(1, Math.max(0, a));
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
}

function forwardBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLambda = (lon2 - lon1) * DEG_TO_RAD;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (Math.atan2(y, x) * RAD_TO_DEG + 360) % 360;
}

/**
 * Computes the percentage of distance (>= 10 m segments) spent facing a headwind.
 * `windDirectionDeg` is meteorological wind-from bearing (0 = North, 90 = East, etc.).
 * A segment counts as headwind when cos(travelBearing - windDirectionDeg) > 0.35
 * (traveling within ~69.5° of straight into the oncoming wind).
 */
export function computeHeadwindPercent(
  latlngPoints: Array<[number, number]>,
  windDirectionDeg: number,
): number | undefined {
  if (!Number.isFinite(windDirectionDeg) || latlngPoints.length < 2) {
    return undefined;
  }

  let totalDistance = 0;
  let headwindDistance = 0;
  let anchor: [number, number] | null = null;

  for (const point of latlngPoints) {
    if (!point) {
      continue;
    }
    const [lat, lon] = point;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      continue;
    }
    if (!anchor) {
      anchor = [lat, lon];
      continue;
    }

    const [anchorLat, anchorLon] = anchor;
    const segmentDistance = haversineDistanceMeters(anchorLat, anchorLon, lat, lon);
    if (segmentDistance < MIN_HEADWIND_SEGMENT_METERS) {
      continue;
    }

    const bearing = forwardBearingDeg(anchorLat, anchorLon, lat, lon);
    const cosAngle = Math.cos((bearing - windDirectionDeg) * DEG_TO_RAD);
    totalDistance += segmentDistance;
    if (cosAngle > HEADWIND_COSINE_THRESHOLD) {
      headwindDistance += segmentDistance;
    }
    anchor = [lat, lon];
  }

  if (totalDistance <= 0) {
    return undefined;
  }

  return Math.max(0, Math.min(100, Math.round((headwindDistance / totalDistance) * 100)));
}

const CLIMB_GRADE_THRESHOLD = 0.015; // +1.5%
const DESCENT_GRADE_THRESHOLD = -0.015; // -1.5%
const ALTITUDE_SMOOTH_RADIUS = 2;

function smoothSeries(values: readonly number[], radius: number): number[] {
  const result = new Array<number>(values.length);
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - radius);
    const end = Math.min(values.length - 1, i + radius);
    let sum = 0;
    let count = 0;
    for (let j = start; j <= end; j++) {
      const val = values[j];
      if (typeof val === "number" && Number.isFinite(val)) {
        sum += val;
        count++;
      }
    }
    result[i] = count > 0 ? sum / count : (values[i] ?? 0);
  }
  return result;
}

/**
 * Classifies stream time into climb (> +1.5%), descent (< -1.5%), and flat segments
 * using a lightly smoothed altitude series to guard against GPS/barometer noise.
 */
export function computeTerrainSplitsFromStreams(input: {
  time?: number[];
  altitude?: number[];
  distance?: number[];
}): {
  climbTimeSeconds: number;
  descentTimeSeconds: number;
  flatTimeSeconds: number;
} | undefined {
  const { time, altitude, distance } = input;
  if (!time || !altitude || !distance) {
    return undefined;
  }

  const len = Math.min(time.length, altitude.length, distance.length);
  if (len < 2) {
    return undefined;
  }

  const smoothedAlt = smoothSeries(altitude.slice(0, len), ALTITUDE_SMOOTH_RADIUS);
  let climbTimeSeconds = 0;
  let descentTimeSeconds = 0;
  let flatTimeSeconds = 0;

  for (let i = 1; i < len; i++) {
    const tPrev = time[i - 1];
    const tCurr = time[i];
    const dPrev = distance[i - 1];
    const dCurr = distance[i];
    const aPrev = smoothedAlt[i - 1];
    const aCurr = smoothedAlt[i];

    if (
      tPrev === undefined ||
      tCurr === undefined ||
      dPrev === undefined ||
      dCurr === undefined ||
      aPrev === undefined ||
      aCurr === undefined ||
      !Number.isFinite(tPrev) ||
      !Number.isFinite(tCurr) ||
      !Number.isFinite(dPrev) ||
      !Number.isFinite(dCurr) ||
      !Number.isFinite(aPrev) ||
      !Number.isFinite(aCurr)
    ) {
      continue;
    }

    const dt = tCurr - tPrev;
    if (dt <= 0) {
      continue;
    }

    const dd = dCurr - dPrev;
    if (dd < 1) {
      flatTimeSeconds += dt;
      continue;
    }

    const grade = (aCurr - aPrev) / dd;
    if (grade > CLIMB_GRADE_THRESHOLD) {
      climbTimeSeconds += dt;
    } else if (grade < DESCENT_GRADE_THRESHOLD) {
      descentTimeSeconds += dt;
    } else {
      flatTimeSeconds += dt;
    }
  }

  const total = climbTimeSeconds + descentTimeSeconds + flatTimeSeconds;
  if (total <= 0) {
    return undefined;
  }

  return {
    climbTimeSeconds: Math.round(climbTimeSeconds),
    descentTimeSeconds: Math.round(descentTimeSeconds),
    flatTimeSeconds: Math.round(flatTimeSeconds),
  };
}

const RUN_SPEED_THRESHOLD_MPS = 2.1;
const PAUSED_SPEED_THRESHOLD_MPS = 0.4;
const MIN_STOP_SECONDS = 5;

function isFootSportType(sportType: string): boolean {
  const s = sportType.toLowerCase();
  return s.includes("run") || s.includes("walk") || s.includes("hike") || s.includes("trail");
}

/**
 * Computes run / walk / paused time, moving %, and distinct stop count (>= 5s)
 * from Strava activity streams. For non-foot sports, active moving time is recorded
 * under `runTimeSeconds` and `walkTimeSeconds` is 0.
 */
export function computePacingBreakdownFromStreams(
  input: {
    time?: number[];
    velocity_smooth?: number[];
    moving?: boolean[];
  },
  sportType: string,
): PacingBreakdown | undefined {
  const { time, velocity_smooth, moving } = input;
  if (!time || time.length < 2 || (!velocity_smooth && !moving)) {
    return undefined;
  }

  const len = Math.min(
    time.length,
    velocity_smooth ? velocity_smooth.length : Infinity,
    moving ? moving.length : Infinity,
  );
  if (len < 2) {
    return undefined;
  }

  const isFoot = isFootSportType(sportType);
  let runTimeSeconds = 0;
  let walkTimeSeconds = 0;
  let pausedTimeSeconds = 0;
  let stopCount = 0;
  let hasMoved = false;
  let currentPauseSeconds = 0;

  for (let i = 1; i < len; i++) {
    const tPrev = time[i - 1];
    const tCurr = time[i];
    if (
      tPrev === undefined ||
      tCurr === undefined ||
      !Number.isFinite(tPrev) ||
      !Number.isFinite(tCurr)
    ) {
      continue;
    }

    const dt = tCurr - tPrev;
    if (dt <= 0) {
      continue;
    }

    const speed = velocity_smooth?.[i];
    const hasSpeed = typeof speed === "number" && Number.isFinite(speed);
    const movingFlag = moving?.[i];
    const isPaused =
      movingFlag === false || (hasSpeed && speed < PAUSED_SPEED_THRESHOLD_MPS);

    if (isPaused) {
      pausedTimeSeconds += dt;
      if (hasMoved) {
        currentPauseSeconds += dt;
      }
      continue;
    }

    if (currentPauseSeconds >= MIN_STOP_SECONDS) {
      stopCount++;
    }
    currentPauseSeconds = 0;
    hasMoved = true;

    if (isFoot && hasSpeed) {
      if (speed >= RUN_SPEED_THRESHOLD_MPS) {
        runTimeSeconds += dt;
      } else {
        walkTimeSeconds += dt;
      }
    } else {
      runTimeSeconds += dt;
    }
  }

  if (hasMoved && currentPauseSeconds >= MIN_STOP_SECONDS) {
    stopCount++;
  }

  const totalTime = runTimeSeconds + walkTimeSeconds + pausedTimeSeconds;
  if (totalTime <= 0) {
    return undefined;
  }

  const activeTime = runTimeSeconds + walkTimeSeconds;
  const movingPercent = Math.max(
    0,
    Math.min(100, Math.round((activeTime / totalTime) * 100)),
  );

  return {
    runTimeSeconds: Math.round(runTimeSeconds),
    walkTimeSeconds: Math.round(walkTimeSeconds),
    pausedTimeSeconds: Math.round(pausedTimeSeconds),
    movingPercent,
    stopCount,
  };
}

function formatCompactDuration(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  if (rounded < 60) {
    return `${rounded}s`;
  }
  const totalMins = Math.round(rounded / 60);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${mins}m`;
}

function formatHoursMinutes(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${mins}m`;
}

export function buildSprucedTitle(
  activity: ActivityInput,
  tone: SpruceTone,
  titleMode: "keep" | "replace" | "prefix",
  protectCustomTitles = true,
): string {
  if (titleMode === "keep") {
    return activity.name;
  }

  if (protectCustomTitles && !isDefaultStravaTitle(activity.name, activity.sportType)) {
    return activity.name;
  }

  const isSlowPotato = activity.maxSpeedMps * 2.2369362920544 <= 11;
  const isLong = metersToMiles(activity.distanceMeters) >= 40;
  const isRainy = Boolean(
    activity.weather?.condition.toLowerCase().includes("rain") ||
      activity.weather?.condition.toLowerCase().includes("storm"),
  );

  if (titleMode === "prefix") {
    let prefix = TITLE_PREFIX_BY_TONE[tone];
    if (isSlowPotato) {
      prefix =
        tone === "wholesome"
          ? "Cozy Cruise"
          : tone === "hype"
            ? "Recovery Legend"
            : tone === "chaotic"
              ? "Potato Velocity Protocol"
              : "Potato-Pace Edition";
    } else if (isRainy) {
      prefix = tone === "dry_wit" ? "Damp Obligation" : "Rain-Soaked Grit";
    } else if (isLong) {
      prefix = tone === "hype" ? "Epic Haul" : "Long-Haul Dispatch";
    }
    return `${prefix} | ${activity.name}`;
  }

  // titleMode === "replace"
  if (isSlowPotato) {
    const potatoTitles: Record<SpruceTone, string> = {
      roast: "Outpaced by a Scenic Potato",
      hype: "World-Class Recovery Cruise",
      dry_wit: "Low-Velocity Errand Confirmed",
      wholesome: "Slow Miles and Good Vibes",
      chaotic: "Potato Mode Fully Engaged",
    };
    return potatoTitles[tone];
  }
  if (isRainy) {
    const rainTitles: Record<SpruceTone, string> = {
      roast: "Voluntary Shower With Extra Steps",
      hype: "Weatherproof Legend Session",
      dry_wit: "Precipitation Encountered",
      wholesome: "Dancing Through the Raindrops",
      chaotic: "Soggy Gremlin Commute",
    };
    return rainTitles[tone];
  }
  if (isLong) {
    const longTitles: Record<SpruceTone, string> = {
      roast: "Too Stubborn to Call a Ride Home",
      hype: "Absolute Distance Masterclass",
      dry_wit: "Extended Outdoor Excursion",
      wholesome: "Miles of Gratitude and Open Road",
      chaotic: "Accidentally Entered Another County",
    };
    return longTitles[tone];
  }
  return TITLE_REPLACE_BY_TONE[tone];
}

export function runSpeedRoast(ctx: ModuleContext): string {
  const rawMode = ctx.options?.["mode"];
  const mode: SpeedComparisonMode = rawMode === "animal" ? "animal" : "roast";
  return `🏎️ ${getSpeedRoastLine(
    ctx.activity.maxSpeedMps,
    ctx.tone,
    ctx.unitSystem,
    ctx.activity.roastVariantSeed,
    mode,
  )}`;
}

export function runDailyMiles(ctx: ModuleContext): string {
  const earlier = ctx.activity.dailyDistanceBeforeMeters ?? 0;
  const total = earlier + ctx.activity.distanceMeters;
  const formattedTotal = formatDistance(total, ctx.unitSystem);
  const formattedCurrent = formatDistance(ctx.activity.distanceMeters, ctx.unitSystem);

  if (earlier > 0) {
    return `📍 Today: ${formattedTotal} (+${formattedCurrent})`;
  }
  return `📍 Today: ${formattedTotal}`;
}

export function runBibleVerse(ctx: ModuleContext): string {
  const verse = getDailyBibleVerse(ctx.activity.startDateIso);
  return `📖 "${verse.text}" (${verse.reference})`;
}

export function runCalorieTranslator(ctx: ModuleContext): string {
  const kcal = estimateCalories(ctx.activity);
  const glazedDonuts = (kcal / 260).toFixed(1);
  const tacos = (kcal / 290).toFixed(1);
  const pizzaSlices = (kcal / 300).toFixed(1);
  const kcalText = kcal.toLocaleString("en-US");

  const byTone: Record<SpruceTone, string> = {
    roast: `🔥 ~${kcalText} kcal (${glazedDonuts} glazed donuts)`,
    hype: `🔥 ~${kcalText} kcal (${tacos} tacos)`,
    dry_wit: `🔥 ~${kcalText} kcal (${pizzaSlices} pizza slices)`,
    wholesome: `🔥 ~${kcalText} kcal (${tacos} tacos earned)`,
    chaotic: `🔥 ~${kcalText} kcal (${glazedDonuts} donuts / ${pizzaSlices} slices)`,
  };
  return byTone[ctx.tone];
}

export function runElevationRealityCheck(ctx: ModuleContext): string {
  const gainMeters = ctx.activity.totalElevationGainMeters;
  const formattedGain = formatElevation(gainMeters, ctx.unitSystem);
  const flightsOfStairs = Math.max(1, Math.round(metersToFeet(gainMeters) / 10));

  let base: string;
  if (gainMeters < 20) {
    const flatByTone: Record<SpruceTone, string> = {
      roast: `⛰️ ${formattedGain} gained (pancake flat)`,
      hype: `⛰️ ${formattedGain} gained (flat-track fast)`,
      dry_wit: `⛰️ ${formattedGain} gained (gravity off duty)`,
      wholesome: `⛰️ ${formattedGain} gained (smooth flat miles)`,
      chaotic: `⛰️ ${formattedGain} gained (dropped-tortilla flat)`,
    };
    base = flatByTone[ctx.tone];
  } else {
    const empireRatio = gainMeters / 381;
    const landmark =
      empireRatio >= 0.4
        ? `~${empireRatio.toFixed(1)}x Empire State`
        : `~${flightsOfStairs.toLocaleString("en-US")} flights of stairs`;
    base = `⛰️ ${formattedGain} climbed (${landmark})`;
  }

  const splits = ctx.activity.terrainSplits;
  if (!splits) {
    return base;
  }

  const extras: string[] = [];
  if (splits.climbTimeSeconds > 0 || splits.descentTimeSeconds > 0) {
    extras.push(
      `${formatCompactDuration(splits.climbTimeSeconds)} climb / ${formatCompactDuration(splits.descentTimeSeconds)} descent`,
    );
  }
  if (splits.peaksCrossed.length > 0) {
    extras.push(`Peaks: ${splits.peaksCrossed.join(", ")}`);
  }

  return extras.length > 0 ? `${base} · ${extras.join(" · ")}` : base;
}

function getUtcDayMs(isoDate: string): number | undefined {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

function formatBeatLastYear(
  ytdMeters: number,
  activity: ActivityInput,
  goals: SpruceGoals | undefined,
  unitSystem: UnitSystem,
): string | null {
  if (goals?.beatLastYearEnabled === false) {
    return null;
  }
  const refMeters =
    typeof activity.lastYearSameDayDistanceMeters === "number"
      ? activity.lastYearSameDayDistanceMeters
      : activity.lastYearYtdDistanceMeters;
  if (typeof refMeters !== "number") {
    return null;
  }

  const unit = unitSystem === "metric" ? "km" : "mi";
  const diff = ytdMeters - refMeters;
  if (Math.abs(diff) < (unitSystem === "metric" ? 500 : METERS_PER_MILE / 2)) {
    return "even with last year";
  }
  const absText = formatWholeDistance(Math.abs(diff), unitSystem);
  return diff > 0
    ? `+${absText} ${unit} vs last year`
    : `-${absText} ${unit} vs last year`;
}

function formatRaceCountdown(
  activity: ActivityInput,
  goals: SpruceGoals | undefined,
  unitSystem: UnitSystem,
): string | null {
  if (!goals?.raceDateIso) {
    return null;
  }
  const raceDayMs = getUtcDayMs(goals.raceDateIso);
  const actDayMs = getUtcDayMs(activity.startDateIso);
  if (raceDayMs === undefined || actDayMs === undefined) {
    return null;
  }
  const daysRemaining = Math.round((raceDayMs - actDayMs) / 86_400_000);
  if (daysRemaining < 0) {
    return null;
  }
  const label = goals.raceName?.trim() || "Race";
  if (daysRemaining === 0) {
    return `${label} today`;
  }

  if (typeof goals.raceTargetDistanceMeters === "number" && goals.raceTargetDistanceMeters > 0) {
    const unit = unitSystem === "metric" ? "km" : "mi";
    const ytdMeters = activity.ytdDistanceMeters ?? 0;
    const remainingMeters = goals.raceTargetDistanceMeters - ytdMeters;
    if (remainingMeters > 0) {
      const weeks = Math.max(1 / 7, daysRemaining / 7);
      const weeklyMeters = remainingMeters / weeks;
      return `${label} in ${daysRemaining}d (${formatDistanceNumber(weeklyMeters, unitSystem)} ${unit}/wk)`;
    }
  }

  return `${label} in ${daysRemaining}d`;
}

export function runStreakAndYtd(ctx: ModuleContext): string {
  const parts: string[] = [];
  const { streakDays, streakRestDaysUsed, ytdDistanceMeters, ytdGoalMeters } = ctx.activity;
  const goals = ctx.goals;
  const unit = ctx.unitSystem === "metric" ? "km" : "mi";

  if (typeof streakDays === "number" && streakDays > 0) {
    const allowance = goals?.streakRestDaysPerWeek ?? 0;
    if (allowance > 0) {
      if (typeof streakRestDaysUsed === "number") {
        parts.push(
          `${streakDays}-day streak (${streakRestDaysUsed}/${allowance} rest used)`,
        );
      } else {
        const dayWord = allowance === 1 ? "day" : "days";
        parts.push(`${streakDays}-day streak (${allowance} rest ${dayWord}/wk)`);
      }
    } else {
      parts.push(`${streakDays}-day streak`);
    }
  }

  if (typeof ytdDistanceMeters === "number" && ytdDistanceMeters >= 0) {
    const currentVal = Math.round(
      ctx.unitSystem === "metric"
        ? metersToKm(ytdDistanceMeters)
        : metersToMiles(ytdDistanceMeters),
    ).toLocaleString("en-US");
    if (typeof ytdGoalMeters === "number" && ytdGoalMeters > 0) {
      const goalVal = Math.round(
        ctx.unitSystem === "metric"
          ? metersToKm(ytdGoalMeters)
          : metersToMiles(ytdGoalMeters),
      ).toLocaleString("en-US");
      const pct = Math.min(999, Math.round((ytdDistanceMeters / ytdGoalMeters) * 100));
      parts.push(`${currentVal} / ${goalVal} ${unit} (${pct}%)`);
    } else {
      parts.push(`YTD ${currentVal} ${unit}`);
    }

    const vsLastYear = formatBeatLastYear(ytdDistanceMeters, ctx.activity, goals, ctx.unitSystem);
    if (vsLastYear) {
      parts.push(vsLastYear);
    }
  }

  const race = formatRaceCountdown(ctx.activity, goals, ctx.unitSystem);
  if (race) {
    parts.push(race);
  }

  if (parts.length === 0) {
    return "⚡ Another brick in the base";
  }

  return `⚡ ${parts.join(" · ")}`;
}

function formatDaylightNote(
  startDateIso: string,
  elapsedTimeSeconds: number,
  weather: NonNullable<ActivityInput["weather"]>,
): string | null {
  if (weather.isDaylight === false) {
    return "after dark";
  }
  if (typeof weather.goldenHourMinutes !== "number" || weather.goldenHourMinutes <= 0) {
    return null;
  }
  const mins = Math.round(weather.goldenHourMinutes);
  if (mins <= 0) {
    return null;
  }
  const startMs = new Date(startDateIso).getTime();
  const endMs = Number.isNaN(startMs) ? NaN : startMs + elapsedTimeSeconds * 1000;
  const sunsetMs = weather.sunsetIso ? new Date(weather.sunsetIso).getTime() : NaN;
  const sunriseMs = weather.sunriseIso ? new Date(weather.sunriseIso).getTime() : NaN;

  if (!Number.isNaN(endMs) && !Number.isNaN(sunsetMs)) {
    const distToSunset = Math.abs(sunsetMs - endMs);
    const distToSunrise = Number.isNaN(sunriseMs) ? Infinity : Math.abs(startMs - sunriseMs);
    if (distToSunset <= distToSunrise) {
      return endMs <= sunsetMs ? `beat sunset by ${mins}m` : `${mins}m past sunset`;
    }
  }
  if (!Number.isNaN(startMs) && !Number.isNaN(sunriseMs)) {
    return startMs >= sunriseMs ? `${mins}m past sunrise` : `golden hour (${mins}m)`;
  }
  return `golden hour (${mins}m)`;
}

export function runWeatherExcuse(ctx: ModuleContext): string {
  const weather = ctx.activity.weather;
  if (!weather) {
    return "🌤️ No forecast — full credit earned";
  }

  const temp = formatTemp(weather.tempC, ctx.unitSystem);
  const wind = formatWind(weather.windKph, ctx.unitSystem);
  const cond = weather.condition.trim();
  const condLower = cond.toLowerCase();
  const skyIcon =
    condLower.includes("storm") || condLower.includes("thunder")
      ? "⛈️"
      : condLower.includes("rain") || condLower.includes("drizzle")
        ? "🌧️"
        : condLower.includes("snow")
          ? "❄️"
          : condLower.includes("cloud") || condLower.includes("overcast") || condLower.includes("fog")
            ? "☁️"
            : condLower.includes("sun") || condLower.includes("clear")
              ? "☀️"
              : "🌤️";
  const parts = [`🌡️ ${temp}`];

  if (typeof weather.feelsLikeC === "number" && Math.abs(weather.feelsLikeC - weather.tempC) >= 3) {
    parts.push(`feels like ${formatTemp(weather.feelsLikeC, ctx.unitSystem)}`);
  }

  if (cond.length > 0) {
    parts.push(cond);
  }

  if (typeof weather.windGustKph === "number" && weather.windGustKph - weather.windKph >= 8) {
    parts.push(`💨 ${wind} wind (gusts ${formatWind(weather.windGustKph, ctx.unitSystem)})`);
  } else {
    parts.push(`💨 ${wind} wind`);
  }

  if (typeof weather.headwindPercent === "number" && Math.round(weather.headwindPercent) > 0) {
    parts.push(`${Math.round(weather.headwindPercent)}% headwind`);
  }

  if (typeof weather.aqi === "number" && weather.aqi >= 51) {
    parts.push(`AQI ${Math.round(weather.aqi)}`);
  }

  if (typeof weather.uvIndex === "number" && weather.uvIndex >= 6) {
    parts.push(`UV ${Math.round(weather.uvIndex)}`);
  }

  const daylightNote = formatDaylightNote(
    ctx.activity.startDateIso,
    ctx.activity.elapsedTimeSeconds,
    weather,
  );
  if (daylightNote) {
    parts.push(daylightNote);
  }

  const isWindy = weather.windKph >= 20;
  const isWet = condLower.includes("rain") || condLower.includes("snow");

  const base = `${skyIcon} ${parts.join(" · ")}`;
  return isWet || isWindy ? `${base} (bonus grit)` : base;
}

export function runEffortVerdict(ctx: ModuleContext): string {
  const { movingTimeSeconds, elapsedTimeSeconds, averageHeartrate, pacingBreakdown } =
    ctx.activity;
  const movingRatio = pacingBreakdown
    ? Math.min(100, Math.round(pacingBreakdown.movingPercent))
    : elapsedTimeSeconds > 0
      ? Math.min(100, Math.round((movingTimeSeconds / elapsedTimeSeconds) * 100))
      : 100;

  let base: string;
  if (typeof averageHeartrate === "number") {
    let verdict: string;
    if (averageHeartrate >= 165) {
      verdict = "Full send";
    } else if (averageHeartrate >= 145) {
      verdict = "Honest tempo";
    } else if (averageHeartrate >= 125) {
      verdict = "Steady aerobic";
    } else {
      verdict = "Easy social pace";
    }
    base = `${Math.round(averageHeartrate)} bpm avg · ${movingRatio}% moving · ${verdict}`;
  } else {
    const verdict = movingRatio >= 90 ? "Focused work" : "Café-stop pace";
    base = `${movingRatio}% moving · ${verdict}`;
  }

  if (!pacingBreakdown) {
    return `🫀 ${base}`;
  }

  const extras: string[] = [];
  const splitParts: string[] = [];
  if (pacingBreakdown.walkTimeSeconds > 0) {
    if (pacingBreakdown.runTimeSeconds > 0) {
      splitParts.push(`${formatCompactDuration(pacingBreakdown.runTimeSeconds)} run`);
    }
    splitParts.push(`${formatCompactDuration(pacingBreakdown.walkTimeSeconds)} walk`);
  }
  if (pacingBreakdown.pausedTimeSeconds > 0) {
    splitParts.push(`${formatCompactDuration(pacingBreakdown.pausedTimeSeconds)} paused`);
  }
  if (splitParts.length > 0) {
    extras.push(splitParts.join(" / "));
  }
  if (pacingBreakdown.stopCount > 0) {
    const stopWord = pacingBreakdown.stopCount === 1 ? "stop" : "stops";
    extras.push(`${pacingBreakdown.stopCount} ${stopWord}`);
  }

  return extras.length > 0 ? `🫀 ${base} · ${extras.join(" · ")}` : `🫀 ${base}`;
}

export function runGearNudge(ctx: ModuleContext): string {
  const { gearName, gearDistanceMeters, sportType } = ctx.activity;
  const isFoot = isFootSportType(sportType);
  const icon = isFoot ? "👟" : "🚲";
  if (!gearName) {
    return `${icon} No gear linked`;
  }

  if (typeof gearDistanceMeters === "number" && gearDistanceMeters >= 0) {
    const unit = ctx.unitSystem === "metric" ? "km" : "mi";
    const loggedVal = Math.round(
      ctx.unitSystem === "metric"
        ? metersToKm(gearDistanceMeters)
        : metersToMiles(gearDistanceMeters),
    ).toLocaleString("en-US");
    const miles = metersToMiles(gearDistanceMeters);
    const isRun = sportType.toLowerCase().includes("run");
    const nudge = isRun
      ? miles >= 350
        ? " (fresh pair soon)"
        : ""
      : miles >= 2500
        ? " (check chain)"
        : "";
    return `${icon} ${gearName}: ${loggedVal} ${unit}${nudge}`;
  }

  return `${icon} ${gearName}`;
}

export function runDailyWisdomPacks(ctx: ModuleContext): string {
  const rawPack = ctx.options?.["pack"];
  const pack: WisdomPackId | undefined =
    rawPack === "stoic" || rawPack === "dad_jokes" || rawPack === "endurance_lore"
      ? rawPack
      : undefined;
  const entry = getDailyWisdom(ctx.activity.startDateIso, pack);
  return entry.attribution
    ? `💡 "${entry.text}" (${entry.attribution})`
    : `💡 ${entry.text}`;
}

export function buildProgressBar(ratio: number, width = 10): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const filled = Math.round(clamped * width);
  return `${"▓".repeat(filled)}${"░".repeat(width - filled)}`;
}

function getDayOfYear(isoDate: string): {
  year: number;
  dayOfYear: number;
  daysInYear: number;
} {
  const parsed = new Date(isoDate);
  const date = Number.isNaN(parsed.getTime()) ? new Date("2026-01-01T00:00:00Z") : parsed;
  const year = date.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const currentUtc = Date.UTC(year, date.getUTCMonth(), date.getUTCDate());
  const dayOfYear = Math.floor((currentUtc - startOfYear) / 86_400_000) + 1;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return { year, dayOfYear, daysInYear: isLeap ? 366 : 365 };
}

function formatDistanceNumber(meters: number, unitSystem: UnitSystem): string {
  const value = unitSystem === "metric" ? metersToKm(meters) : metersToMiles(meters);
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatWholeDistance(meters: number, unitSystem: UnitSystem): string {
  const value = unitSystem === "metric" ? metersToKm(meters) : metersToMiles(meters);
  return Math.round(value).toLocaleString("en-US");
}

export function runDailyActiveGoal(ctx: ModuleContext): string {
  const goals = ctx.goals ?? DEFAULT_GOALS;
  if (goals.dailyActiveMode === "minutes") {
    const earlierMin = ctx.activity.dailyActiveMinutesBefore ?? 0;
    const currentMin = ctx.activity.movingTimeSeconds / 60;
    const totalMin = earlierMin + currentMin;
    const targetMin = goals.dailyMinutesTarget;
    const pct = Math.round((totalMin / targetMin) * 100);
    const check = pct >= 100 ? " ✓" : "";
    return `🎯 Daily goal: ${Math.round(totalMin)} / ${Math.round(targetMin)} min (${pct}%${check})`;
  }

  const earlierMeters = ctx.activity.dailyDistanceBeforeMeters ?? 0;
  const totalMeters = earlierMeters + ctx.activity.distanceMeters;
  const targetMeters = goals.dailyDistanceTargetMeters;
  const pct = Math.round((totalMeters / targetMeters) * 100);
  const check = pct >= 100 ? " ✓" : "";
  const unit = ctx.unitSystem === "metric" ? "km" : "mi";
  const currentText = formatDistanceNumber(totalMeters, ctx.unitSystem);
  const targetText = formatDistanceNumber(targetMeters, ctx.unitSystem);
  return `🎯 Daily goal: ${currentText} / ${targetText} ${unit} (${pct}%${check})`;
}

export function runYearlyGoal(ctx: ModuleContext): string {
  const goals = ctx.goals;
  const targetMeters =
    goals?.yearlyDistanceTargetMeters ??
    ctx.activity.ytdGoalMeters ??
    DEFAULT_GOALS.yearlyDistanceTargetMeters;
  const ytdMeters = ctx.activity.ytdDistanceMeters ?? ctx.activity.distanceMeters;
  const ratio = ytdMeters / targetMeters;
  const pct = Math.round(ratio * 100);
  const bar = buildProgressBar(ratio);
  const unit = ctx.unitSystem === "metric" ? "km" : "mi";
  const ytdText = formatWholeDistance(ytdMeters, ctx.unitSystem);
  const targetText = formatWholeDistance(targetMeters, ctx.unitSystem);

  const { year, dayOfYear, daysInYear } = getDayOfYear(ctx.activity.startDateIso);
  const expectedMeters = targetMeters * (dayOfYear / daysInYear);
  const deltaMeters = ytdMeters - expectedMeters;
  const metersPerDay = targetMeters / daysInYear;
  const deltaDays = Math.round(deltaMeters / metersPerDay);

  const paceText =
    deltaDays === 0
      ? "on pace"
      : deltaDays > 0
        ? `+${deltaDays}d pace`
        : `${deltaDays}d pace`;

  const parts = [`🏁 ${year} goal: ${bar} ${pct}% (${ytdText} / ${targetText} ${unit} · ${paceText})`];

  const {
    mtdDistanceMeters,
    mtdMinutes,
    mtdElevationGainMeters,
    ytdMinutes,
    ytdElevationGainMeters,
  } = ctx.activity;

  if (goals?.monthlyDistanceTargetMeters && typeof mtdDistanceMeters === "number") {
    const mPct = Math.round((mtdDistanceMeters / goals.monthlyDistanceTargetMeters) * 100);
    parts.push(
      `Month: ${formatWholeDistance(mtdDistanceMeters, ctx.unitSystem)} / ${formatWholeDistance(goals.monthlyDistanceTargetMeters, ctx.unitSystem)} ${unit} (${mPct}%)`,
    );
  }
  if (goals?.monthlyMinutesTarget && typeof mtdMinutes === "number") {
    const mPct = Math.round((mtdMinutes / goals.monthlyMinutesTarget) * 100);
    parts.push(
      `Month time: ${formatHoursMinutes(mtdMinutes)} / ${formatHoursMinutes(goals.monthlyMinutesTarget)} (${mPct}%)`,
    );
  }
  if (goals?.monthlyElevationTargetMeters && typeof mtdElevationGainMeters === "number") {
    const mPct = Math.round((mtdElevationGainMeters / goals.monthlyElevationTargetMeters) * 100);
    parts.push(
      `Month vert: ${formatElevation(mtdElevationGainMeters, ctx.unitSystem)} / ${formatElevation(goals.monthlyElevationTargetMeters, ctx.unitSystem)} (${mPct}%)`,
    );
  }
  if (goals?.yearlyMinutesTarget && typeof ytdMinutes === "number") {
    const yPct = Math.round((ytdMinutes / goals.yearlyMinutesTarget) * 100);
    parts.push(
      `Year time: ${formatHoursMinutes(ytdMinutes)} / ${formatHoursMinutes(goals.yearlyMinutesTarget)} (${yPct}%)`,
    );
  }
  if (goals?.yearlyElevationTargetMeters && typeof ytdElevationGainMeters === "number") {
    const yPct = Math.round((ytdElevationGainMeters / goals.yearlyElevationTargetMeters) * 100);
    parts.push(
      `Year vert: ${formatElevation(ytdElevationGainMeters, ctx.unitSystem)} / ${formatElevation(goals.yearlyElevationTargetMeters, ctx.unitSystem)} (${yPct}%)`,
    );
  }

  const vsLastYear = formatBeatLastYear(ytdMeters, ctx.activity, goals, ctx.unitSystem);
  if (vsLastYear) {
    parts.push(vsLastYear);
  }

  const race = formatRaceCountdown(ctx.activity, goals, ctx.unitSystem);
  if (race) {
    parts.push(race);
  }

  return parts.join(" · ");
}

export function runYtdCounter(ctx: ModuleContext): string {
  const ytdMeters = ctx.activity.ytdDistanceMeters ?? ctx.activity.distanceMeters;
  const unit = ctx.unitSystem === "metric" ? "km" : "mi";
  const ytdText = formatWholeDistance(ytdMeters, ctx.unitSystem);
  const {
    ytdActivityCount,
    ytdElevationGainMeters,
    ytdMinutes,
    mtdDistanceMeters,
    startDateIso,
  } = ctx.activity;
  const goals = ctx.goals;
  const { year } = getDayOfYear(startDateIso);

  const parts = [`📅 YTD: ${ytdText} ${unit}`];
  if (typeof ytdActivityCount === "number" && ytdActivityCount >= 0) {
    parts.push(`#${ytdActivityCount.toLocaleString("en-US")} of ${year}`);
  }
  if (typeof ytdElevationGainMeters === "number" && ytdElevationGainMeters >= 0) {
    parts.push(formatElevation(ytdElevationGainMeters, ctx.unitSystem));
  }
  if (typeof ytdMinutes === "number" && ytdMinutes >= 0) {
    parts.push(formatHoursMinutes(ytdMinutes));
  }

  if (goals?.monthlyDistanceTargetMeters && typeof mtdDistanceMeters === "number") {
    const mPct = Math.round((mtdDistanceMeters / goals.monthlyDistanceTargetMeters) * 100);
    parts.push(
      `MTD ${formatWholeDistance(mtdDistanceMeters, ctx.unitSystem)} / ${formatWholeDistance(goals.monthlyDistanceTargetMeters, ctx.unitSystem)} ${unit} (${mPct}%)`,
    );
  } else if (typeof mtdDistanceMeters === "number") {
    parts.push(`MTD ${formatWholeDistance(mtdDistanceMeters, ctx.unitSystem)} ${unit}`);
  }

  const vsLastYear = formatBeatLastYear(ytdMeters, ctx.activity, goals, ctx.unitSystem);
  if (vsLastYear) {
    parts.push(vsLastYear);
  }

  return parts.join(" · ");
}

export interface ModuleMetadata {
  label: string;
  run: (ctx: ModuleContext) => string;
}

export const MODULE_RUNNERS: Record<
  Exclude<SpruceModuleId, "ai_title_sprucer" | "custom_signoff">,
  ModuleMetadata
> = {
  speed_roast: { label: "Speed Roast", run: runSpeedRoast },
  daily_miles: { label: "Daily Miles", run: runDailyMiles },
  bible_verse: { label: "Daily Bible Verse", run: runBibleVerse },
  calorie_translator: { label: "Calorie Translator", run: runCalorieTranslator },
  daily_active_goal: { label: "Daily Active Goal", run: runDailyActiveGoal },
  yearly_goal: { label: "Yearly Goal", run: runYearlyGoal },
  ytd_counter: { label: "YTD Counter", run: runYtdCounter },
  elevation_reality_check: {
    label: "Elevation Reality Check",
    run: runElevationRealityCheck,
  },
  streak_and_ytd: { label: "Streak & YTD", run: runStreakAndYtd },
  weather_excuse: { label: "Weather Excuse", run: runWeatherExcuse },
  effort_verdict: { label: "Effort Verdict", run: runEffortVerdict },
  gear_nudge: { label: "Gear Nudge", run: runGearNudge },
  daily_wisdom_packs: { label: "Daily Wisdom", run: runDailyWisdomPacks },
};
