import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearPeaksCacheForTests, fetchPeaksCrossed } from "./peaks.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("peaks service", () => {
  beforeEach(() => {
    clearPeaksCacheForTests();
  });

  it("queries Overpass with padded bbox, matches peaks by proximity in route order, dedupes, and caps at maxPeaks", async () => {
    let capturedUrl = "";
    let capturedBody = "";

    const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      capturedUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      capturedBody = typeof init?.body === "string" ? init.body : "";
      return jsonResponse({
        elements: [
          { type: "node", lat: 37.93, lon: -122.58, tags: { name: "Third Peak" } },
          { type: "node", lat: 37.90, lon: -122.58, tags: { name: "First Peak" } },
          { type: "node", lat: 37.9002, lon: -122.5801, tags: { name: "first  peak" } },
          { type: "node", lat: 37.915, lon: -122.58, tags: { name: "Second Peak" } },
          { type: "node", lat: 37.95, lon: -122.70, tags: { name: "Far Away Peak" } },
          { type: "node", lat: 37.92, lon: -122.58, tags: {} },
          { type: "way", lat: 37.92, lon: -122.58, tags: { name: "Not A Node" } },
        ],
      });
    }) as unknown as typeof fetch;

    const result = await fetchPeaksCrossed({
      latlngStream: [
        [37.89, -122.58],
        [37.90, -122.58],
        [37.915, -122.58],
        [37.93, -122.58],
      ],
      maxPeaks: 2,
      proximityMeters: 150,
      fetchFn,
    });

    expect(capturedUrl).toBe("https://overpass-api.de/api/interpreter");
    const decoded = decodeURIComponent(capturedBody);
    expect(decoded).toContain('data=[out:json][timeout:5];node["natural"="peak"]["name"](');
    expect(result).toEqual(["First Peak", "Second Peak"]);
  });

  it("skips queries for fewer than 2 points or oversized bounding boxes", async () => {
    const fetchFn = vi.fn() as unknown as typeof fetch;

    expect(await fetchPeaksCrossed({ latlngStream: [[37.9, -122.5]], fetchFn })).toEqual([]);
    expect(
      await fetchPeaksCrossed({
        latlngStream: [
          [37.0, -122.0],
          [39.0, -122.0],
        ],
        fetchFn,
      }),
    ).toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("caches Overpass peak results by rounded bbox and filters per route", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse({
        elements: [
          { type: "node", lat: 37.91, lon: -122.58, tags: { name: "Mount Tam" } },
          { type: "node", lat: 37.92, lon: -122.59, tags: { name: "Ridge Peak" } },
        ],
      }),
    ) as unknown as typeof fetch;

    const routeA = await fetchPeaksCrossed({
      latlngStream: [
        [37.905, -122.58],
        [37.91, -122.58],
      ],
      fetchFn,
    });
    expect(routeA).toEqual(["Mount Tam"]);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    const routeB = await fetchPeaksCrossed({
      latlngStream: [
        [37.918, -122.59],
        [37.92, -122.59],
      ],
      fetchFn,
    });
    expect(routeB).toEqual(["Ridge Peak"]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("returns empty array on Overpass HTTP errors or exceptions", async () => {
    const httpErrorFetch = vi.fn(async () => new Response("rate limited", { status: 429 })) as unknown as typeof fetch;
    expect(
      await fetchPeaksCrossed({
        latlngStream: [
          [37.90, -122.58],
          [37.91, -122.58],
        ],
        fetchFn: httpErrorFetch,
      }),
    ).toEqual([]);

    const throwingFetch = vi.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    expect(
      await fetchPeaksCrossed({
        latlngStream: [
          [37.90, -122.58],
          [37.91, -122.58],
        ],
        fetchFn: throwingFetch,
      }),
    ).toEqual([]);
  });

  it("does not cache empty results when Overpass returns a non-empty remark", async () => {
    let callCount = 0;
    const fetchFn = vi.fn(async () => {
      callCount += 1;
      if (callCount === 1) {
        return jsonResponse({
          remark: "runtime error: Query timed out in \"query\" at line 1 after 6 seconds.",
          elements: [],
        });
      }
      return jsonResponse({
        elements: [{ type: "node", lat: 37.91, lon: -122.58, tags: { name: "Retry Peak" } }],
      });
    }) as unknown as typeof fetch;

    const stream: Array<[number, number]> = [
      [37.905, -122.58],
      [37.91, -122.58],
    ];
    expect(await fetchPeaksCrossed({ latlngStream: stream, fetchFn })).toEqual([]);
    expect(await fetchPeaksCrossed({ latlngStream: stream, fetchFn })).toEqual(["Retry Peak"]);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("scales longitude bounding box padding by 1/cos(latitude) at high latitudes", async () => {
    let capturedBody = "";
    const fetchFn = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      capturedBody = typeof init?.body === "string" ? init.body : "";
      return jsonResponse({ elements: [] });
    }) as unknown as typeof fetch;

    await fetchPeaksCrossed({
      latlngStream: [
        [69.65, 18.95],
        [69.651, 18.951],
      ],
      proximityMeters: 2000,
      fetchFn,
    });

    const decoded = decodeURIComponent(capturedBody);
    const match = decoded.match(/\(([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\)/);
    expect(match).not.toBeNull();
    const south = Number(match![1]);
    const west = Number(match![2]);
    const north = Number(match![3]);
    const east = Number(match![4]);

    const latSpan = north - south;
    const lngSpan = east - west;
    // At ~69.65 deg N, 1 / cos(lat) ≈ 2.87, so longitude bbox span must be significantly wider than latitude span.
    expect(lngSpan).toBeGreaterThan(latSpan * 1.5);
  });
});
