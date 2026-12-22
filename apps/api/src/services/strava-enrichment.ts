const STRAVA_API_BASE_URL = "https://www.strava.com/api/v3";
const REQUEST_TIMEOUT_MS = 4000;
const GEAR_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const GEAR_CACHE_MAX_ENTRIES = 500;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface StravaStreamSet {
  time?: number[];
  distance?: number[];
  altitude?: number[];
  latlng?: Array<[number, number]>;
  velocity_smooth?: number[];
  moving?: boolean[];
}

export interface StravaActivityTotal {
  count: number;
  distance: number;
  moving_time: number;
  elevation_gain: number;
}

export interface StravaAthleteStats {
  ytd_run_totals?: StravaActivityTotal;
  ytd_ride_totals?: StravaActivityTotal;
  ytd_swim_totals?: StravaActivityTotal;
}

export interface StravaGearSummary {
  name: string;
  distanceMeters: number;
}

export interface TerrainSplitsData {
  climbTimeSeconds: number;
  descentTimeSeconds: number;
  flatTimeSeconds: number;
  peaksCrossed: string[];
}

export interface PacingBreakdownData {
  runTimeSeconds: number;
  walkTimeSeconds: number;
  pausedTimeSeconds: number;
  movingPercent: number;
  stopCount: number;
}

interface CachedGearEntry {
  value: StravaGearSummary;
  expiresAt: number;
}

const gearCache = new Map<string, CachedGearEntry>();

export function clearGearCacheForTests(): void {
  gearCache.clear();
}

function createTimeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  if (typeof timer === "object" && "unref" in timer && typeof timer.unref === "function") {
    timer.unref();
  }
  return controller.signal;
}

function extractNullableNumberArray(rawStream: unknown): Array<number | null> | undefined {
  if (!rawStream || typeof rawStream !== "object") {
    return undefined;
  }
  const data = (rawStream as { data?: unknown }).data;
  if (!Array.isArray(data)) {
    return undefined;
  }
  const result = data.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
  return result.some((v) => v !== null) ? result : undefined;
}

function extractNullableBooleanArray(rawStream: unknown): Array<boolean | null> | undefined {
  if (!rawStream || typeof rawStream !== "object") {
    return undefined;
  }
  const data = (rawStream as { data?: unknown }).data;
  if (!Array.isArray(data)) {
    return undefined;
  }
  const result = data.map((v) => (typeof v === "boolean" ? v : null));
  return result.some((v) => v !== null) ? result : undefined;
}

function extractNullableLatLngArray(rawStream: unknown): Array<[number, number] | null> | undefined {
  if (!rawStream || typeof rawStream !== "object") {
    return undefined;
  }
  const data = (rawStream as { data?: unknown }).data;
  if (!Array.isArray(data)) {
    return undefined;
  }
  const coords: Array<[number, number] | null> = data.map((item) => {
    if (
      Array.isArray(item) &&
      item.length >= 2 &&
      typeof item[0] === "number" &&
      typeof item[1] === "number" &&
      Number.isFinite(item[0]) &&
      Number.isFinite(item[1])
    ) {
      return [item[0], item[1]];
    }
    return null;
  });
  return coords.some((v) => v !== null) ? coords : undefined;
}

function compactAlignedStream<T>(
  raw: Array<T | null> | undefined,
  keptIndices: number[],
): T[] | undefined {
  if (!raw) {
    return undefined;
  }
  const result: T[] = [];
  for (const idx of keptIndices) {
    if (idx >= raw.length) {
      break;
    }
    const value = raw[idx];
    if (value !== null && value !== undefined) {
      result.push(value);
    }
  }
  return result.length > 0 ? result : undefined;
}

export async function fetchStravaActivityStreams(
  accessToken: string,
  activityId: number,
  fetchFn: typeof fetch = fetch,
): Promise<StravaStreamSet | undefined> {
  if (!accessToken || !Number.isFinite(activityId)) {
    return undefined;
  }

  try {
    const url =
      `${STRAVA_API_BASE_URL}/activities/${encodeURIComponent(String(activityId))}/streams` +
      `?keys=time,distance,altitude,latlng,velocity_smooth,moving&key_by_type=true`;
    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: createTimeoutSignal(REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      return undefined;
    }

    const payload = (await res.json()) as Record<string, unknown>;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return undefined;
    }

    const rawTime = extractNullableNumberArray(payload.time);
    const rawDistance = extractNullableNumberArray(payload.distance);
    const rawAltitude = extractNullableNumberArray(payload.altitude);
    const rawLatlng = extractNullableLatLngArray(payload.latlng);
    const rawVelocitySmooth = extractNullableNumberArray(payload.velocity_smooth);
    const rawMoving = extractNullableBooleanArray(payload.moving);

    const activeArrays: Array<readonly unknown[]> = [
      rawTime,
      rawDistance,
      rawAltitude,
      rawLatlng,
      rawVelocitySmooth,
      rawMoving,
    ].filter((arr): arr is NonNullable<typeof arr> => arr !== undefined);

    if (activeArrays.length === 0) {
      return undefined;
    }

    const maxLen = activeArrays.reduce((max, arr) => Math.max(max, arr.length), 0);
    const keptIndices: number[] = [];
    for (let i = 0; i < maxLen; i += 1) {
      let validAtIndex = true;
      for (const arr of activeArrays) {
        if (i < arr.length && arr[i] === null) {
          validAtIndex = false;
          break;
        }
      }
      if (validAtIndex) {
        keptIndices.push(i);
      }
    }

    if (keptIndices.length === 0) {
      return undefined;
    }

    const streams: StravaStreamSet = {};
    const time = compactAlignedStream(rawTime, keptIndices);
    const distance = compactAlignedStream(rawDistance, keptIndices);
    const altitude = compactAlignedStream(rawAltitude, keptIndices);
    const latlng = compactAlignedStream(rawLatlng, keptIndices);
    const velocitySmooth = compactAlignedStream(rawVelocitySmooth, keptIndices);
    const moving = compactAlignedStream(rawMoving, keptIndices);

    if (time) streams.time = time;
    if (distance) streams.distance = distance;
    if (altitude) streams.altitude = altitude;
    if (latlng) streams.latlng = latlng;
    if (velocitySmooth) streams.velocity_smooth = velocitySmooth;
    if (moving) streams.moving = moving;

    return Object.keys(streams).length > 0 ? streams : undefined;
  } catch {
    return undefined;
  }
}

function normalizeTotal(raw: unknown): StravaActivityTotal | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const count = obj.count;
  const distance = obj.distance;
  const movingTime = obj.moving_time;
  const elevationGain = obj.elevation_gain;

  if (
    typeof distance !== "number" ||
    !Number.isFinite(distance) ||
    typeof movingTime !== "number" ||
    !Number.isFinite(movingTime)
  ) {
    return undefined;
  }

  return {
    count: typeof count === "number" && Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0,
    distance: Math.max(0, distance),
    moving_time: Math.max(0, Math.round(movingTime)),
    elevation_gain:
      typeof elevationGain === "number" && Number.isFinite(elevationGain)
        ? Math.max(0, elevationGain)
        : 0,
  };
}

export async function fetchStravaAthleteStats(
  accessToken: string,
  athleteId: number,
  fetchFn: typeof fetch = fetch,
): Promise<StravaAthleteStats | undefined> {
  if (!accessToken || !Number.isFinite(athleteId)) {
    return undefined;
  }

  try {
    const url = `${STRAVA_API_BASE_URL}/athletes/${encodeURIComponent(String(athleteId))}/stats`;
    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: createTimeoutSignal(REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      return undefined;
    }

    const payload = (await res.json()) as Record<string, unknown>;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return undefined;
    }

    const stats: StravaAthleteStats = {};
    const run = normalizeTotal(payload.ytd_run_totals);
    const ride = normalizeTotal(payload.ytd_ride_totals);
    const swim = normalizeTotal(payload.ytd_swim_totals);

    if (run) stats.ytd_run_totals = run;
    if (ride) stats.ytd_ride_totals = ride;
    if (swim) stats.ytd_swim_totals = swim;

    return Object.keys(stats).length > 0 ? stats : undefined;
  } catch {
    return undefined;
  }
}

export function pickYtdTotalsForSport(
  stats: StravaAthleteStats | undefined,
  sportType: string,
): StravaActivityTotal | undefined {
  if (!stats) {
    return undefined;
  }

  const normalized = sportType.trim().toLowerCase().replace(/[\s_-]+/g, "");
  switch (normalized) {
    case "run":
    case "trailrun":
    case "virtualrun":
      return stats.ytd_run_totals;
    case "ride":
    case "cycling":
    case "gravelride":
    case "mountainbikeride":
    case "virtualride":
    case "ebikeride":
    case "emountainbikeride":
    case "velomobile":
    case "handcycle":
      return stats.ytd_ride_totals;
    case "swim":
      return stats.ytd_swim_totals;
    default:
      return undefined;
  }
}

function readGearCache(gearId: string): StravaGearSummary | undefined {
  const entry = gearCache.get(gearId);
  if (!entry) {
    return undefined;
  }
  if (Date.now() >= entry.expiresAt) {
    gearCache.delete(gearId);
    return undefined;
  }
  return entry.value;
}

function writeGearCache(gearId: string, value: StravaGearSummary): void {
  if (gearCache.has(gearId)) {
    gearCache.delete(gearId);
  }
  while (gearCache.size >= GEAR_CACHE_MAX_ENTRIES) {
    const oldestKey = gearCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    gearCache.delete(oldestKey);
  }
  gearCache.set(gearId, {
    value,
    expiresAt: Date.now() + GEAR_CACHE_TTL_MS,
  });
}

export async function fetchStravaGear(
  accessToken: string,
  gearId: string,
  fetchFn: typeof fetch = fetch,
): Promise<StravaGearSummary | undefined> {
  const trimmedId = gearId.trim();
  if (!accessToken || !trimmedId) {
    return undefined;
  }

  const cached = readGearCache(trimmedId);
  if (cached) {
    return cached;
  }

  try {
    const url = `${STRAVA_API_BASE_URL}/gear/${encodeURIComponent(trimmedId)}`;
    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: createTimeoutSignal(REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      return undefined;
    }

    const payload = (await res.json()) as Record<string, unknown>;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return undefined;
    }

    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const distance = payload.distance;
    if (!name || typeof distance !== "number" || !Number.isFinite(distance) || distance < 0) {
      return undefined;
    }

    const summary: StravaGearSummary = {
      name,
      distanceMeters: Math.round(distance),
    };
    writeGearCache(trimmedId, summary);
    return summary;
  } catch {
    return undefined;
  }
}

function parseDateKeyMs(dateKey: string): number | null {
  const trimmed = dateKey.trim();
  if (!DATE_KEY_PATTERN.test(trimmed)) {
    return null;
  }
  const [yStr, mStr, dStr] = trimmed.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const ms = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(ms)) {
    return null;
  }
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/**
 * Computes consecutive streak days walking backwards from `todayDateKey`
 * (always counting `todayDateKey` as active), allowing up to `restDaysPerWeek`
 * missed days in any rolling 7-day window. Unbridged trailing rest days are not counted.
 */
export function computeStreakFromDates(params: {
  activityDateKeys: string[];
  todayDateKey: string;
  restDaysPerWeek?: number;
}): { streakDays: number; restDaysUsed: number } {
  const todayMs = parseDateKeyMs(params.todayDateKey);
  if (todayMs === null) {
    return { streakDays: 1, restDaysUsed: 0 };
  }

  const rawRestDays = params.restDaysPerWeek ?? 0;
  const restDaysPerWeek = Number.isFinite(rawRestDays)
    ? Math.max(0, Math.min(6, Math.floor(rawRestDays)))
    : 0;

  const activeOffsets = new Set<number>([0]);
  let maxActiveOffset = 0;

  for (const key of params.activityDateKeys) {
    const ms = parseDateKeyMs(key);
    if (ms === null || ms > todayMs) {
      continue;
    }
    const offset = Math.round((todayMs - ms) / MS_PER_DAY);
    activeOffsets.add(offset);
    if (offset > maxActiveOffset) {
      maxActiveOffset = offset;
    }
  }

  let streakDays = 0;
  let restDaysUsed = 0;
  let pendingRestDays = 0;
  const acceptedRestOffsets: number[] = [];

  for (let offset = 0; offset <= maxActiveOffset; offset += 1) {
    if (activeOffsets.has(offset)) {
      streakDays += pendingRestDays + 1;
      restDaysUsed += pendingRestDays;
      pendingRestDays = 0;
      continue;
    }

    if (restDaysPerWeek === 0) {
      break;
    }

    // Count accepted rest days inside the rolling 7-day window ending at this offset.
    let restInWindow = 0;
    for (let i = acceptedRestOffsets.length - 1; i >= 0; i -= 1) {
      const prevOffset = acceptedRestOffsets[i];
      if (prevOffset !== undefined && offset - prevOffset < 7) {
        restInWindow += 1;
      } else {
        break;
      }
    }

    if (restInWindow < restDaysPerWeek) {
      acceptedRestOffsets.push(offset);
      pendingRestDays += 1;
    } else {
      break;
    }
  }

  return { streakDays, restDaysUsed };
}
