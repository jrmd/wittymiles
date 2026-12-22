export interface ActivityWeatherData {
  tempC: number;
  windKph: number;
  condition: string;
  feelsLikeC?: number;
  windGustKph?: number;
  windDirectionDeg?: number;
  headwindPercent?: number;
  aqi?: number;
  uvIndex?: number;
  sunriseIso?: string;
  sunsetIso?: string;
  isDaylight?: boolean;
  goldenHourMinutes?: number;
}

export interface FetchActivityWeatherParams {
  startLatLng?: [number, number] | null;
  startDateIso: string;
  elapsedTimeSeconds: number;
  latlngStream?: Array<[number, number]>;
  fetchFn?: typeof fetch;
}

const ARCHIVE_API_URL = "https://archive-api.open-meteo.com/v1/archive";
const FORECAST_API_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_QUALITY_API_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

const ARCHIVE_AGE_THRESHOLD_MS = 5 * 24 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 4000;
const WEATHER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const WEATHER_CACHE_MAX_ENTRIES = 500;
const GOLDEN_HOUR_WINDOW_MINUTES = 60;
const HEADWIND_COS_THRESHOLD = 0.35;
const MIN_HEADWIND_SEGMENT_METERS = 10;
const EARTH_RADIUS_METERS = 6_371_000;

interface DaylightInterval {
  sunriseIso: string;
  sunriseMs: number;
  sunsetIso: string;
  sunsetMs: number;
}

type BaseWeatherData = Omit<
  ActivityWeatherData,
  "headwindPercent" | "sunriseIso" | "sunsetIso" | "isDaylight" | "goldenHourMinutes"
>;

type CachedWeatherPayload = {
  weather: BaseWeatherData;
  daylightIntervals: DaylightInterval[];
};

type CachedWeatherEntry = {
  value: CachedWeatherPayload;
  expiresAt: number;
};

const weatherCache = new Map<string, CachedWeatherEntry>();

export function clearWeatherCacheForTests(): void {
  weatherCache.clear();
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

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toUtcHourKey(date: Date): string {
  return `${date.toISOString().slice(0, 13)}:00`;
}

function parseUtcIso(value: string): number | null {
  const normalized =
    value.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMeters(a: [number, number], b: [number, number]): number {
  const dLat = toRadians(b[0] - a[0]);
  const dLng = toRadians(b[1] - a[1]);
  const lat1 = toRadians(a[0]);
  const lat2 = toRadians(b[0]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function initialBearingDeg(a: [number, number], b: [number, number]): number {
  const lat1 = toRadians(a[0]);
  const lat2 = toRadians(b[0]);
  const dLng = toRadians(b[1] - a[1]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Computes the percentage of route distance traveling into the wind.
 * `windDirectionDeg` is the meteorological wind-from bearing (0 = wind blowing from North).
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

  for (let i = 1; i < latlngPoints.length; i += 1) {
    const prev = latlngPoints[i - 1];
    const curr = latlngPoints[i];
    if (!prev || !curr || !isValidLatLng(prev[0], prev[1]) || !isValidLatLng(curr[0], curr[1])) {
      continue;
    }

    const segmentMeters = haversineMeters(prev, curr);
    if (segmentMeters < MIN_HEADWIND_SEGMENT_METERS) {
      continue;
    }

    const travelDeg = initialBearingDeg(prev, curr);
    const angleDiffRad = toRadians(travelDeg - windDirectionDeg);
    totalDistance += segmentMeters;
    if (Math.cos(angleDiffRad) > HEADWIND_COS_THRESHOLD) {
      headwindDistance += segmentMeters;
    }
  }

  if (totalDistance <= 0) {
    return undefined;
  }

  return Math.round((headwindDistance / totalDistance) * 100);
}

export function mapWmoWeatherCode(code: number | null | undefined): string {
  if (typeof code !== "number" || !Number.isFinite(code)) {
    return "mixed";
  }

  switch (code) {
    case 0:
      return "clear";
    case 1:
    case 2:
      return "partly cloudy";
    case 3:
      return "overcast";
    case 45:
    case 48:
      return "fog";
    case 51:
    case 53:
      return "light drizzle";
    case 55:
      return "drizzle";
    case 56:
    case 57:
      return "freezing drizzle";
    case 61:
    case 80:
      return "light rain";
    case 63:
    case 81:
      return "steady rain";
    case 65:
    case 82:
      return "heavy rain";
    case 66:
    case 67:
      return "freezing rain";
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return "snow";
    case 95:
    case 96:
    case 99:
      return "thunderstorm";
    default:
      return "mixed";
  }
}

interface OpenMeteoHourlyPayload {
  time?: unknown;
  temperature_2m?: unknown;
  apparent_temperature?: unknown;
  wind_speed_10m?: unknown;
  wind_gusts_10m?: unknown;
  wind_direction_10m?: unknown;
  weather_code?: unknown;
  uv_index?: unknown;
  us_aqi?: unknown;
}

interface OpenMeteoDailyPayload {
  time?: unknown;
  sunrise?: unknown;
  sunset?: unknown;
}

interface OpenMeteoResponse {
  hourly?: OpenMeteoHourlyPayload;
  daily?: OpenMeteoDailyPayload;
}

function getArrayEntry<T>(value: unknown, index: number): T | undefined {
  if (!Array.isArray(value) || index < 0 || index >= value.length) {
    return undefined;
  }
  return value[index] as T;
}

function findTimeIndex(times: unknown, targetKey: string): number {
  if (!Array.isArray(times) || times.length === 0) {
    return -1;
  }
  const exactIndex = times.findIndex((entry) => entry === targetKey);
  if (exactIndex >= 0) {
    return exactIndex;
  }
  const prefix = targetKey.slice(0, 13);
  const prefixIndex = times.findIndex(
    (entry) => typeof entry === "string" && entry.startsWith(prefix),
  );
  return prefixIndex;
}

function buildDaylightIntervals(daily: OpenMeteoDailyPayload | undefined): DaylightInterval[] {
  if (!daily) {
    return [];
  }

  const parseSeries = (raw: unknown): Array<{ iso: string; ms: number }> => {
    if (!Array.isArray(raw)) {
      return [];
    }
    const entries: Array<{ iso: string; ms: number }> = [];
    for (const item of raw) {
      if (typeof item !== "string") {
        continue;
      }
      const ms = parseUtcIso(item);
      if (ms !== null) {
        entries.push({ iso: item, ms });
      }
    }
    entries.sort((a, b) => a.ms - b.ms);
    return entries;
  };

  const sunrises = parseSeries(daily.sunrise);
  const sunsets = parseSeries(daily.sunset);
  const intervals: DaylightInterval[] = [];
  let sunsetIdx = 0;

  for (const sunrise of sunrises) {
    while (sunsetIdx < sunsets.length && (sunsets[sunsetIdx]?.ms ?? -Infinity) <= sunrise.ms) {
      sunsetIdx += 1;
    }
    const sunset = sunsets[sunsetIdx];
    if (!sunset) {
      break;
    }
    intervals.push({
      sunriseIso: sunrise.iso,
      sunriseMs: sunrise.ms,
      sunsetIso: sunset.iso,
      sunsetMs: sunset.ms,
    });
    sunsetIdx += 1;
  }

  return intervals;
}

function computeSolarFields(
  intervals: DaylightInterval[],
  startMs: number,
  endMs: number,
): Pick<ActivityWeatherData, "sunriseIso" | "sunsetIso" | "isDaylight" | "goldenHourMinutes"> | undefined {
  if (intervals.length === 0) {
    return undefined;
  }

  const containingEnd = intervals.find(
    (interval) => endMs >= interval.sunriseMs && endMs < interval.sunsetMs,
  );
  const containingStart = intervals.find(
    (interval) => startMs >= interval.sunriseMs && startMs < interval.sunsetMs,
  );
  const target =
    containingEnd ??
    containingStart ??
    intervals.reduce((best, curr) => {
      const bestDist = Math.min(Math.abs(endMs - best.sunriseMs), Math.abs(endMs - best.sunsetMs));
      const currDist = Math.min(Math.abs(endMs - curr.sunriseMs), Math.abs(endMs - curr.sunsetMs));
      return currDist < bestDist ? curr : best;
    });

  const solar: Pick<
    ActivityWeatherData,
    "sunriseIso" | "sunsetIso" | "isDaylight" | "goldenHourMinutes"
  > = {
    sunriseIso: target.sunriseIso,
    sunsetIso: target.sunsetIso,
    isDaylight: endMs >= target.sunriseMs && endMs < target.sunsetMs,
  };

  const minutesBeforeSunset = (target.sunsetMs - endMs) / 60_000;
  const minutesAfterSunrise = (endMs - target.sunriseMs) / 60_000;
  if (
    minutesBeforeSunset > 0 &&
    minutesBeforeSunset <= GOLDEN_HOUR_WINDOW_MINUTES
  ) {
    solar.goldenHourMinutes = Math.round(minutesBeforeSunset);
  } else if (
    minutesAfterSunrise > 0 &&
    minutesAfterSunrise <= GOLDEN_HOUR_WINDOW_MINUTES
  ) {
    solar.goldenHourMinutes = Math.round(minutesAfterSunrise);
  }

  return solar;
}

function readFiniteNumber(value: unknown, index: number): number | undefined {
  const entry = getArrayEntry<unknown>(value, index);
  return typeof entry === "number" && Number.isFinite(entry) ? entry : undefined;
}

function readCache(key: string): CachedWeatherPayload | undefined {
  const entry = weatherCache.get(key);
  if (!entry) {
    return undefined;
  }
  if (Date.now() >= entry.expiresAt) {
    weatherCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function writeCache(key: string, value: CachedWeatherPayload): void {
  if (weatherCache.has(key)) {
    weatherCache.delete(key);
  }
  while (weatherCache.size >= WEATHER_CACHE_MAX_ENTRIES) {
    const oldestKey = weatherCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    weatherCache.delete(oldestKey);
  }
  weatherCache.set(key, {
    value,
    expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
  });
}

async function fetchAqiForHour(params: {
  latStr: string;
  lngStr: string;
  startDate: string;
  endDate: string;
  hourKey: string;
  fetchFn: typeof fetch;
}): Promise<number | undefined> {
  try {
    const url = new URL(AIR_QUALITY_API_URL);
    url.searchParams.set("latitude", params.latStr);
    url.searchParams.set("longitude", params.lngStr);
    url.searchParams.set("hourly", "us_aqi");
    url.searchParams.set("timezone", "UTC");
    url.searchParams.set("start_date", params.startDate);
    url.searchParams.set("end_date", params.endDate);

    const res = await params.fetchFn(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: createTimeoutSignal(REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      return undefined;
    }

    const data = (await res.json()) as OpenMeteoResponse;
    const hourly = data?.hourly;
    if (!hourly) {
      return undefined;
    }

    const idx = findTimeIndex(hourly.time, params.hourKey);
    const rawAqi = readFiniteNumber(hourly.us_aqi, idx);
    if (rawAqi === undefined || rawAqi < 0) {
      return undefined;
    }
    return Math.round(rawAqi);
  } catch {
    return undefined;
  }
}

export async function fetchActivityWeather(
  params: FetchActivityWeatherParams,
): Promise<ActivityWeatherData | undefined> {
  const { startLatLng, startDateIso, elapsedTimeSeconds, latlngStream } = params;
  if (!startLatLng || !isValidLatLng(startLatLng[0], startLatLng[1])) {
    return undefined;
  }

  const startMs = Date.parse(startDateIso);
  if (!Number.isFinite(startMs)) {
    return undefined;
  }

  const startDate = new Date(startMs);
  const safeElapsedSeconds =
    Number.isFinite(elapsedTimeSeconds) && elapsedTimeSeconds > 0
      ? elapsedTimeSeconds
      : 0;
  const endMs = startMs + safeElapsedSeconds * 1000;
  const endDate = new Date(endMs);

  // Privacy: round coordinates to 2 decimal places (~1.1 km grid) before caching or outbound requests.
  const roundedLat = roundCoord(startLatLng[0]);
  const roundedLng = roundCoord(startLatLng[1]);
  const latStr = roundedLat.toFixed(2);
  const lngStr = roundedLng.toFixed(2);
  const hourKey = toUtcHourKey(startDate);
  const cacheKey = `${latStr}:${lngStr}:${hourKey}`;

  let cached = readCache(cacheKey);
  if (!cached) {
    const fetchFn = params.fetchFn ?? fetch;
    const startDateKey = toUtcDateKey(startDate);
    const endDateKey = toUtcDateKey(endDate);
    const isArchive = Date.now() - startMs > ARCHIVE_AGE_THRESHOLD_MS;

    const paddedStartDateKey = toUtcDateKey(new Date(startMs - MS_PER_DAY));
    const rawPaddedEndDateKey = toUtcDateKey(new Date(endMs + MS_PER_DAY));
    const todayUtcKey = toUtcDateKey(new Date());
    const paddedEndDateKey =
      isArchive && rawPaddedEndDateKey > todayUtcKey ? todayUtcKey : rawPaddedEndDateKey;

    const hourlyParams = isArchive
      ? "temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code"
      : "temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code,uv_index";

    const weatherUrl = new URL(isArchive ? ARCHIVE_API_URL : FORECAST_API_URL);
    weatherUrl.searchParams.set("latitude", latStr);
    weatherUrl.searchParams.set("longitude", lngStr);
    weatherUrl.searchParams.set("hourly", hourlyParams);
    weatherUrl.searchParams.set("daily", "sunrise,sunset");
    weatherUrl.searchParams.set("timezone", "UTC");
    weatherUrl.searchParams.set("wind_speed_unit", "kmh");
    weatherUrl.searchParams.set("start_date", paddedStartDateKey);
    weatherUrl.searchParams.set("end_date", paddedEndDateKey);

    try {
      const [weatherRes, aqi] = await Promise.all([
        fetchFn(weatherUrl.toString(), {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: createTimeoutSignal(REQUEST_TIMEOUT_MS),
        }),
        fetchAqiForHour({
          latStr,
          lngStr,
          startDate: startDateKey,
          endDate: endDateKey,
          hourKey,
          fetchFn,
        }),
      ]);

      if (!weatherRes.ok) {
        return undefined;
      }

      const payload = (await weatherRes.json()) as OpenMeteoResponse;
      const hourly = payload?.hourly;
      if (!hourly) {
        return undefined;
      }

      const hourIdx = findTimeIndex(hourly.time, hourKey);
      const rawTemp = readFiniteNumber(hourly.temperature_2m, hourIdx);
      const rawWind = readFiniteNumber(hourly.wind_speed_10m, hourIdx);
      if (rawTemp === undefined || rawWind === undefined) {
        return undefined;
      }

      const rawFeelsLike = readFiniteNumber(hourly.apparent_temperature, hourIdx);
      const rawGust = readFiniteNumber(hourly.wind_gusts_10m, hourIdx);
      const rawWindDir = readFiniteNumber(hourly.wind_direction_10m, hourIdx);
      const rawWeatherCode = readFiniteNumber(hourly.weather_code, hourIdx);
      const rawUv = isArchive ? undefined : readFiniteNumber(hourly.uv_index, hourIdx);

      const weather: BaseWeatherData = {
        tempC: Math.round(rawTemp * 10) / 10,
        windKph: Math.round(Math.max(0, rawWind)),
        condition: mapWmoWeatherCode(rawWeatherCode),
      };

      if (rawFeelsLike !== undefined) {
        weather.feelsLikeC = Math.round(rawFeelsLike * 10) / 10;
      }
      if (rawGust !== undefined && rawGust >= 0) {
        weather.windGustKph = Math.round(rawGust);
      }
      if (rawWindDir !== undefined) {
        weather.windDirectionDeg = ((Math.round(rawWindDir) % 360) + 360) % 360;
      }
      if (aqi !== undefined) {
        weather.aqi = aqi;
      }
      if (rawUv !== undefined && rawUv >= 0) {
        weather.uvIndex = Math.round(rawUv * 10) / 10;
      }

      cached = {
        weather,
        daylightIntervals: buildDaylightIntervals(payload?.daily),
      };
      writeCache(cacheKey, cached);
    } catch {
      return undefined;
    }
  }

  const result: ActivityWeatherData = { ...cached.weather };
  const solar = computeSolarFields(cached.daylightIntervals, startMs, endMs);
  if (solar) {
    Object.assign(result, solar);
  }
  if (latlngStream && latlngStream.length >= 2 && result.windDirectionDeg !== undefined) {
    const headwindPercent = computeHeadwindPercent(latlngStream, result.windDirectionDeg);
    if (headwindPercent !== undefined) {
      result.headwindPercent = headwindPercent;
    }
  }

  return result;
}
