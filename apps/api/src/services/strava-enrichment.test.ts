import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearGearCacheForTests,
  computeStreakFromDates,
  fetchStravaActivityStreams,
  fetchStravaAthleteStats,
  fetchStravaGear,
  pickYtdTotalsForSport,
} from "./strava-enrichment.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("strava-enrichment service", () => {
  beforeEach(() => {
    clearGearCacheForTests();
  });

  it("fetches and extracts Strava activity streams and handles 404 gracefully", async () => {
    let calledUrl = "";
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      calledUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      return jsonResponse({
        time: { data: [0, 5, 10] },
        distance: { data: [0, 15, 30] },
        altitude: { data: [100, 102, 105] },
        latlng: { data: [[37.7, -122.4], [37.701, -122.4]] },
        velocity_smooth: { data: [3.0, 3.1, 2.9] },
        moving: { data: [true, true, true] },
      });
    }) as unknown as typeof fetch;

    const streams = await fetchStravaActivityStreams("tok-123", 9988, fetchFn);
    expect(calledUrl).toBe(
      "https://www.strava.com/api/v3/activities/9988/streams?keys=time,distance,altitude,latlng,velocity_smooth,moving&key_by_type=true",
    );
    expect(streams).toEqual({
      time: [0, 5, 10],
      distance: [0, 15, 30],
      altitude: [100, 102, 105],
      latlng: [[37.7, -122.4], [37.701, -122.4]],
      velocity_smooth: [3.0, 3.1, 2.9],
      moving: [true, true, true],
    });

    const notFoundFetch = vi.fn(async () => new Response("not found", { status: 404 })) as unknown as typeof fetch;
    expect(await fetchStravaActivityStreams("tok-123", 1, notFoundFetch)).toBeUndefined();
  });

  it("preserves parallel index alignment when a stream contains null or invalid values", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse({
        time: { data: [0, 5, 10, 15] },
        distance: { data: [0, 15, 30, 45] },
        altitude: { data: [100, null, 105, 110] },
        latlng: {
          data: [
            [37.7, -122.4],
            [37.701, -122.4],
            [37.702, -122.4],
            [37.703, -122.4],
          ],
        },
        velocity_smooth: { data: [3.0, 3.1, 2.9, null] },
        moving: { data: [true, false, true, true] },
      }),
    ) as unknown as typeof fetch;

    const streams = await fetchStravaActivityStreams("tok-123", 42, fetchFn);
    expect(streams).toEqual({
      time: [0, 10],
      distance: [0, 30],
      altitude: [100, 105],
      latlng: [
        [37.7, -122.4],
        [37.702, -122.4],
      ],
      velocity_smooth: [3.0, 2.9],
      moving: [true, true],
    });
  });

  it("fetches athlete stats and picks YTD totals by sport", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse({
        ytd_run_totals: { count: 42, distance: 420000, moving_time: 120000, elevation_gain: 5100 },
        ytd_ride_totals: { count: 15, distance: 650000, moving_time: 90000, elevation_gain: 7200 },
        ytd_swim_totals: { count: 8, distance: 16000, moving_time: 18000, elevation_gain: 0 },
      }),
    ) as unknown as typeof fetch;

    const stats = await fetchStravaAthleteStats("tok-123", 777, fetchFn);
    expect(stats?.ytd_run_totals?.distance).toBe(420000);
    expect(pickYtdTotalsForSport(stats, "TrailRun")).toEqual(stats?.ytd_run_totals);
    expect(pickYtdTotalsForSport(stats, "Gravel Ride")).toEqual(stats?.ytd_ride_totals);
    expect(pickYtdTotalsForSport(stats, "Swim")).toEqual(stats?.ytd_swim_totals);
    expect(pickYtdTotalsForSport(stats, "Yoga")).toBeUndefined();
  });

  it("fetches and caches Strava gear summaries", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse({
        id: "g123",
        name: "Hoka Mach 6",
        distance: 412345.6,
      }),
    ) as unknown as typeof fetch;

    const first = await fetchStravaGear("tok-123", "g123", fetchFn);
    const second = await fetchStravaGear("tok-123", "g123", fetchFn);
    expect(first).toEqual({ name: "Hoka Mach 6", distanceMeters: 412346 });
    expect(second).toEqual(first);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    const errFetch = vi.fn(async () => new Response("err", { status: 500 })) as unknown as typeof fetch;
    expect(await fetchStravaGear("tok-123", "g999", errFetch)).toBeUndefined();
  });

  it("computes streaks with 0 and 1-2 rest days per rolling 7-day window", () => {
    // 0 rest days allowed
    expect(
      computeStreakFromDates({
        activityDateKeys: ["2026-12-20", "2026-12-21", "2026-12-22"],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 0,
      }),
    ).toEqual({ streakDays: 3, restDaysUsed: 0 });

    expect(
      computeStreakFromDates({
        activityDateKeys: ["2026-12-19", "2026-12-21", "2026-12-22"],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 0,
      }),
    ).toEqual({ streakDays: 2, restDaysUsed: 0 });

    // Single day today with restDaysPerWeek=2 does not inflate streak
    expect(
      computeStreakFromDates({
        activityDateKeys: ["2026-12-22"],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 2,
      }),
    ).toEqual({ streakDays: 1, restDaysUsed: 0 });

    // 1 rest day per week bridges Dec 20 and Dec 22 via Dec 21
    expect(
      computeStreakFromDates({
        activityDateKeys: ["2026-12-20", "2026-12-22"],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 1,
      }),
    ).toEqual({ streakDays: 3, restDaysUsed: 1 });

    // 1 rest day per week breaks on second missed day inside the same 7-day window
    expect(
      computeStreakFromDates({
        activityDateKeys: ["2026-12-18", "2026-12-20", "2026-12-22"],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 1,
      }),
    ).toEqual({ streakDays: 3, restDaysUsed: 1 });

    // 1 rest day per week succeeds across two separate 7-day windows
    expect(
      computeStreakFromDates({
        activityDateKeys: [
          "2026-12-12",
          "2026-12-13",
          // 2026-12-14 missed (rest day #2)
          "2026-12-15",
          "2026-12-16",
          "2026-12-17",
          "2026-12-18",
          "2026-12-19",
          "2026-12-20",
          // 2026-12-21 missed (rest day #1)
          "2026-12-22",
        ],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 1,
      }),
    ).toEqual({ streakDays: 11, restDaysUsed: 2 });

    // 2 rest days per week bridges two missed days inside a 7-day window
    expect(
      computeStreakFromDates({
        activityDateKeys: ["2026-12-18", "2026-12-20", "2026-12-22"],
        todayDateKey: "2026-12-22",
        restDaysPerWeek: 2,
      }),
    ).toEqual({ streakDays: 5, restDaysUsed: 2 });
  });
});
