export interface FetchPeaksCrossedParams {
  latlngStream?: Array<[number, number]>;
  maxPeaks?: number;
  proximityMeters?: number;
  fetchFn?: typeof fetch;
}

interface PeakNode {
  name: string;
  lat: number;
  lng: number;
}

interface CachedPeaksEntry {
  peaks: PeakNode[];
  expiresAt: number;
}

interface OverpassElement {
  type?: unknown;
  lat?: unknown;
  lon?: unknown;
  tags?: {
    name?: unknown;
  };
}

interface OverpassResponse {
  elements?: unknown;
  remark?: unknown;
}

const OVERPASS_API_URL = "https://overpass-api.de/api/interpreter";
const REQUEST_TIMEOUT_MS = 5000;
const PEAKS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const PEAKS_CACHE_MAX_ENTRIES = 200;
const MAX_BBOX_SPAN_DEG = 1.5;
const DEFAULT_MAX_PEAKS = 5;
const DEFAULT_PROXIMITY_METERS = 150;
const MAX_SAMPLED_POINTS = 500;
const EARTH_RADIUS_METERS = 6_371_000;

const peaksCache = new Map<string, CachedPeaksEntry>();

export function clearPeaksCacheForTests(): void {
  peaksCache.clear();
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

function isValidPoint(point: unknown): point is [number, number] {
  return (
    Array.isArray(point) &&
    point.length >= 2 &&
    typeof point[0] === "number" &&
    typeof point[1] === "number" &&
    Number.isFinite(point[0]) &&
    Number.isFinite(point[1]) &&
    point[0] >= -90 &&
    point[0] <= 90 &&
    point[1] >= -180 &&
    point[1] <= 180
  );
}

function samplePoints(points: Array<[number, number]>, maxCount: number): Array<[number, number]> {
  if (points.length <= maxCount) {
    return points;
  }
  const sampled: Array<[number, number]> = [];
  const step = (points.length - 1) / (maxCount - 1);
  for (let i = 0; i < maxCount; i += 1) {
    const idx = Math.round(i * step);
    const point = points[idx];
    if (point) {
      sampled.push(point);
    }
  }
  return sampled;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(rLat1) * Math.cos(rLat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function floorGrid(value: number): number {
  return Math.round((Math.floor(value * 20 + 1e-9) / 20) * 100) / 100;
}

function ceilGrid(value: number): number {
  return Math.round((Math.ceil(value * 20 - 1e-9) / 20) * 100) / 100;
}

function readCache(key: string): PeakNode[] | undefined {
  const entry = peaksCache.get(key);
  if (!entry) {
    return undefined;
  }
  if (Date.now() >= entry.expiresAt) {
    peaksCache.delete(key);
    return undefined;
  }
  return entry.peaks;
}

function writeCache(key: string, peaks: PeakNode[]): void {
  if (peaksCache.has(key)) {
    peaksCache.delete(key);
  }
  while (peaksCache.size >= PEAKS_CACHE_MAX_ENTRIES) {
    const oldestKey = peaksCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    peaksCache.delete(oldestKey);
  }
  peaksCache.set(key, {
    peaks,
    expiresAt: Date.now() + PEAKS_CACHE_TTL_MS,
  });
}

function normalizePeakName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function fetchPeaksCrossed(
  params: FetchPeaksCrossedParams,
): Promise<string[]> {
  const rawStream = params.latlngStream;
  if (!rawStream || rawStream.length < 2) {
    return [];
  }

  const maxPeaks =
    typeof params.maxPeaks === "number" && Number.isFinite(params.maxPeaks) && params.maxPeaks > 0
      ? Math.floor(params.maxPeaks)
      : DEFAULT_MAX_PEAKS;
  const proximityMeters =
    typeof params.proximityMeters === "number" &&
    Number.isFinite(params.proximityMeters) &&
    params.proximityMeters > 0
      ? params.proximityMeters
      : DEFAULT_PROXIMITY_METERS;

  const validPoints = rawStream.filter(isValidPoint);
  if (validPoints.length < 2) {
    return [];
  }

  const sampled = samplePoints(validPoints, MAX_SAMPLED_POINTS);

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const [lat, lng] of sampled) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  if (maxLat - minLat > MAX_BBOX_SPAN_DEG || maxLng - minLng > MAX_BBOX_SPAN_DEG) {
    return [];
  }

  const latPadDeg = Math.max(0.005, (proximityMeters / 111_000) * 1.5);
  const midLat = (minLat + maxLat) / 2;
  const lngPadDeg = latPadDeg / Math.max(0.1, Math.cos(toRadians(midLat)));
  const south = Math.max(-90, minLat - latPadDeg);
  const west = Math.max(-180, minLng - lngPadDeg);
  const north = Math.min(90, maxLat + latPadDeg);
  const east = Math.min(180, maxLng + lngPadDeg);

  const cacheSouth = Math.max(-90, floorGrid(south));
  const cacheWest = Math.max(-180, floorGrid(west));
  const cacheNorth = Math.min(90, ceilGrid(north));
  const cacheEast = Math.min(180, ceilGrid(east));
  const cacheKey = `${cacheSouth.toFixed(2)}:${cacheWest.toFixed(2)}:${cacheNorth.toFixed(2)}:${cacheEast.toFixed(2)}`;

  let peaks = readCache(cacheKey);
  if (!peaks) {
    const fetchFn = params.fetchFn ?? fetch;
    const query = `[out:json][timeout:5];node["natural"="peak"]["name"](${cacheSouth.toFixed(2)},${cacheWest.toFixed(2)},${cacheNorth.toFixed(2)},${cacheEast.toFixed(2)});out;`;

    try {
      const res = await fetchFn(OVERPASS_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Accept: "application/json",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: createTimeoutSignal(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        return [];
      }

      const payload = (await res.json()) as OverpassResponse;
      if (!Array.isArray(payload?.elements)) {
        return [];
      }

      const parsedPeaks: PeakNode[] = [];
      for (const rawEl of payload.elements) {
        const el = rawEl as OverpassElement;
        if (el?.type !== "node") {
          continue;
        }
        const name = typeof el.tags?.name === "string" ? el.tags.name.trim() : "";
        if (!name || typeof el.lat !== "number" || typeof el.lon !== "number") {
          continue;
        }
        if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon)) {
          continue;
        }
        parsedPeaks.push({ name, lat: el.lat, lng: el.lon });
      }

      const hasRemark = typeof payload.remark === "string" && payload.remark.trim().length > 0;
      peaks = parsedPeaks;
      if (!hasRemark || parsedPeaks.length > 0) {
        writeCache(cacheKey, peaks);
      }
    } catch {
      return [];
    }
  }

  if (peaks.length === 0) {
    return [];
  }

  const matches: Array<{ name: string; firstIndex: number }> = [];
  for (const peak of peaks) {
    for (let i = 0; i < sampled.length; i += 1) {
      const point = sampled[i];
      if (!point) {
        continue;
      }
      if (haversineMeters(point[0], point[1], peak.lat, peak.lng) <= proximityMeters) {
        matches.push({ name: peak.name, firstIndex: i });
        break;
      }
    }
  }

  matches.sort((a, b) => a.firstIndex - b.firstIndex);

  const seen = new Set<string>();
  const orderedNames: string[] = [];
  for (const match of matches) {
    const norm = normalizePeakName(match.name);
    if (seen.has(norm)) {
      continue;
    }
    seen.add(norm);
    orderedNames.push(match.name);
    if (orderedNames.length >= maxPeaks) {
      break;
    }
  }

  return orderedNames;
}
