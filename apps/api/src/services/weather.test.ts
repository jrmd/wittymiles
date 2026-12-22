import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearWeatherCacheForTests,
  computeHeadwindPercent,
  fetchActivityWeather,
  mapWmoWeatherCode,
} from "./weather.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("weather service", () => {
  beforeEach(() => {
    clearWeatherCacheForTests();
  });

  it("maps WMO weather codes to concise readable strings", () => {
    expect(mapWmoWeatherCode(0)).toBe("clear");
    expect(mapWmoWeatherCode(1)).toBe("partly cloudy");
    expect(mapWmoWeatherCode(2)).toBe("partly cloudy");
    expect(mapWmoWeatherCode(3)).toBe("overcast");
    expect(mapWmoWeatherCode(45)).toBe("fog");
    expect(mapWmoWeatherCode(51)).toBe("light drizzle");
    expect(mapWmoWeatherCode(61)).toBe("light rain");
    expect(mapWmoWeatherCode(63)).toBe("steady rain");
    expect(mapWmoWeatherCode(65)).toBe("heavy rain");
    expect(mapWmoWeatherCode(73)).toBe("snow");
    expect(mapWmoWeatherCode(95)).toBe("thunderstorm");
    expect(mapWmoWeatherCode(null)).toBe("mixed");
  });

  it("computes headwind percentage from route bearings and wind-from direction", () => {
    // Traveling due north (~1.1km per 0.01 deg lat)
    const northbound: Array<[number, number]> = [
      [37.70, -122.40],
      [37.71, -122.40],
      [37.72, -122.40],
    ];
    expect(computeHeadwindPercent(northbound, 0)).toBe(100);
    expect(computeHeadwindPercent(northbound, 180)).toBe(0);
    expect(computeHeadwindPercent(northbound, 90)).toBe(0);

    // Out-and-back north then south with north wind -> ~50% headwind
    const outAndBack: Array<[number, number]> = [
      [37.70, -122.40],
      [37.71, -122.40],
      [37.70, -122.40],
    ];
    expect(computeHeadwindPercent(outAndBack, 0)).toBe(50);

    // Segments under 10m are ignored
    const tiny: Array<[number, number]> = [
      [37.70000, -122.40000],
      [37.70001, -122.40000],
    ];
    expect(computeHeadwindPercent(tiny, 0)).toBeUndefined();
  });

  it("rounds coordinates to 2 decimal places, uses forecast API for recent dates, and computes daylight/golden hour", async () => {
    const startDate = new Date(Date.now() - 2 * 60 * 60 * 1000);
    startDate.setUTCMinutes(15, 0, 0);
    const dateKey = startDate.toISOString().slice(0, 10);
    const hourKey = `${startDate.toISOString().slice(0, 13)}:00`;
    const endMs = startDate.getTime() + 3600 * 1000;
    const sunriseIso = new Date(startDate.getTime() - 4 * 3600 * 1000).toISOString().slice(0, 16);
    const sunsetIso = new Date(endMs + 14 * 60_000).toISOString().slice(0, 16);
    const endDateKey = new Date(endMs).toISOString().slice(0, 10);

    const calledUrls: string[] = [];
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calledUrls.push(url);
      if (url.includes("air-quality-api.open-meteo.com")) {
        return jsonResponse({
          hourly: {
            time: [hourKey],
            us_aqi: [68.4],
          },
        });
      }
      return jsonResponse({
        hourly: {
          time: [hourKey],
          temperature_2m: [14.24],
          apparent_temperature: [10.8],
          wind_speed_10m: [21.6],
          wind_gusts_10m: [34.2],
          wind_direction_10m: [0],
          weather_code: [61],
          uv_index: [3.2],
        },
        daily: {
          time: [endDateKey],
          sunrise: [sunriseIso],
          sunset: [sunsetIso],
        },
      });
    }) as unknown as typeof fetch;

    const result = await fetchActivityWeather({
      startLatLng: [37.774929, -122.419416],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 3600,
      latlngStream: [
        [37.77, -122.42],
        [37.78, -122.42],
      ],
      fetchFn,
    });

    const forecastUrl = calledUrls.find((u) => u.startsWith("https://api.open-meteo.com/v1/forecast"));
    expect(forecastUrl).toBeDefined();
    expect(forecastUrl).toContain("uv_index");
    expect(calledUrls.every((u) => !u.includes("37.7749"))).toBe(true);
    expect(calledUrls.every((u) => !u.includes("-122.4194"))).toBe(true);
    expect(calledUrls.every((u) => u.includes("latitude=37.77") && u.includes("longitude=-122.42"))).toBe(true);
    expect(calledUrls.some((u) => u.includes(`start_date=${dateKey}`) && u.includes(`end_date=${endDateKey}`))).toBe(true);

    expect(result).toEqual({
      tempC: 14.2,
      feelsLikeC: 10.8,
      windKph: 22,
      windGustKph: 34,
      windDirectionDeg: 0,
      headwindPercent: 100,
      condition: "light rain",
      aqi: 68,
      uvIndex: 3.2,
      sunriseIso,
      sunsetIso,
      isDaylight: true,
      goldenHourMinutes: 14,
    });
  });

  it("uses archive API for dates older than 5 days and handles midnight wrap", async () => {
    const startDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    startDate.setUTCHours(23, 30, 0, 0);
    const startDateKey = new Date(startDate.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const endDateKey = new Date(startDate.getTime() + 3600 * 1000 + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const hourKey = `${startDate.toISOString().slice(0, 13)}:00`;

    const calledUrls: string[] = [];
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calledUrls.push(url);
      if (url.includes("air-quality-api.open-meteo.com")) {
        return new Response("error", { status: 503 });
      }
      return jsonResponse({
        hourly: {
          time: [hourKey],
          temperature_2m: [9.0],
          wind_speed_10m: [12.0],
          weather_code: [0],
        },
      });
    }) as unknown as typeof fetch;

    const result = await fetchActivityWeather({
      startLatLng: [47.6062, -122.3321],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 3600,
      fetchFn,
    });

    const weatherUrl = calledUrls.find((u) => u.includes("archive-api.open-meteo.com"));
    expect(weatherUrl).toBeDefined();
    expect(weatherUrl).not.toContain("uv_index");
    expect(weatherUrl).toContain(`start_date=${startDateKey}`);
    expect(weatherUrl).toContain(`end_date=${endDateKey}`);
    expect(result).toEqual({
      tempC: 9,
      windKph: 12,
      condition: "clear",
    });
  });

  it("caches weather per rounded grid + hour while recomputing headwind per route", async () => {
    const startDate = new Date(Date.now() - 3600 * 1000);
    const hourKey = `${startDate.toISOString().slice(0, 13)}:00`;
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("air-quality-api.open-meteo.com")) {
        return jsonResponse({ hourly: { time: [hourKey], us_aqi: [42] } });
      }
      return jsonResponse({
        hourly: {
          time: [hourKey],
          temperature_2m: [18],
          wind_speed_10m: [15],
          wind_direction_10m: [0],
          weather_code: [2],
        },
      });
    }) as unknown as typeof fetch;

    const first = await fetchActivityWeather({
      startLatLng: [37.771, -122.421],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 1800,
      latlngStream: [
        [37.77, -122.42],
        [37.78, -122.42],
      ],
      fetchFn,
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(first?.headwindPercent).toBe(100);

    // Same rounded grid (37.77, -122.42), heading southbound (tailwind)
    const second = await fetchActivityWeather({
      startLatLng: [37.774, -122.424],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 1800,
      latlngStream: [
        [37.78, -122.42],
        [37.77, -122.42],
      ],
      fetchFn,
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(second?.headwindPercent).toBe(0);
    expect(second?.aqi).toBe(42);
  });

  it("returns undefined on missing coords, HTTP errors, or timeout", async () => {
    const fetchFn = vi.fn(async () => new Response("fail", { status: 500 })) as unknown as typeof fetch;
    expect(
      await fetchActivityWeather({
        startLatLng: null,
        startDateIso: new Date().toISOString(),
        elapsedTimeSeconds: 1000,
        fetchFn,
      }),
    ).toBeUndefined();
    expect(fetchFn).not.toHaveBeenCalled();

    expect(
      await fetchActivityWeather({
        startLatLng: [37.77, -122.42],
        startDateIso: new Date().toISOString(),
        elapsedTimeSeconds: 1000,
        fetchFn,
      }),
    ).toBeUndefined();

    const throwingFetch = vi.fn(async () => {
      throw new Error("timeout");
    }) as unknown as typeof fetch;
    expect(
      await fetchActivityWeather({
        startLatLng: [37.77, -122.42],
        startDateIso: new Date().toISOString(),
        elapsedTimeSeconds: 1000,
        fetchFn: throwingFetch,
      }),
    ).toBeUndefined();
  });

  it("handles cross-UTC-midnight daylight/sunset by pairing sunrise with next sunset", async () => {
    const startIso = "2026-06-21T02:30:00.000Z";
    const startMs = Date.parse(startIso);
    const hourKey = "2026-06-21T02:00";

    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("air-quality-api.open-meteo.com")) {
        return jsonResponse({ hourly: { time: [hourKey], us_aqi: [30] } });
      }
      return jsonResponse({
        hourly: {
          time: [hourKey],
          temperature_2m: [17],
          wind_speed_10m: [14],
          weather_code: [0],
        },
        daily: {
          time: ["2026-06-20", "2026-06-21", "2026-06-22"],
          sunrise: ["2026-06-20T12:48", "2026-06-21T12:48", "2026-06-22T12:49"],
          sunset: ["2026-06-20T03:35", "2026-06-21T03:35", "2026-06-22T03:35"],
        },
      });
    }) as unknown as typeof fetch;

    // 50-minute US West Coast evening run ending at 03:20Z (15 min before 03:35Z sunset)
    const duringDaylight = await fetchActivityWeather({
      startLatLng: [37.77, -122.42],
      startDateIso: startIso,
      elapsedTimeSeconds: 50 * 60,
      fetchFn,
    });
    expect(duringDaylight?.isDaylight).toBe(true);
    expect(duringDaylight?.sunriseIso).toBe("2026-06-20T12:48");
    expect(duringDaylight?.sunsetIso).toBe("2026-06-21T03:35");
    expect(duringDaylight?.goldenHourMinutes).toBe(15);

    // 90-minute ride starting in the same hour, ending at 04:00Z (after sunset)
    const afterSunset = await fetchActivityWeather({
      startLatLng: [37.77, -122.42],
      startDateIso: new Date(startMs).toISOString(),
      elapsedTimeSeconds: 90 * 60,
      fetchFn,
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(afterSunset?.isDaylight).toBe(false);
    expect(afterSunset?.goldenHourMinutes).toBeUndefined();
  });

  it("isolates daylight and goldenHourMinutes per activity when sharing hourly cache", async () => {
    const startDate = new Date(Date.now() - 2 * 60 * 60 * 1000);
    startDate.setUTCMinutes(10, 0, 0);
    const startMs = startDate.getTime();
    const hourKey = `${startDate.toISOString().slice(0, 13)}:00`;
    const sunriseIso = new Date(startMs - 6 * 3600 * 1000).toISOString().slice(0, 16);
    const sunsetIso = new Date(startMs + 50 * 60_000).toISOString().slice(0, 16);
    const nextSunriseIso = new Date(startMs + 18 * 3600 * 1000).toISOString().slice(0, 16);
    const nextSunsetIso = new Date(startMs + 30 * 3600 * 1000).toISOString().slice(0, 16);

    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("air-quality-api.open-meteo.com")) {
        return jsonResponse({ hourly: { time: [hourKey], us_aqi: [25] } });
      }
      return jsonResponse({
        hourly: {
          time: [hourKey],
          temperature_2m: [19],
          wind_speed_10m: [10],
          weather_code: [1],
        },
        daily: {
          sunrise: [sunriseIso, nextSunriseIso],
          sunset: [sunsetIso, nextSunsetIso],
        },
      });
    }) as unknown as typeof fetch;

    // 20-min run finishes 30 min before sunset -> daylight + goldenHourMinutes: 30
    const shortRun = await fetchActivityWeather({
      startLatLng: [40.71, -74.01],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 20 * 60,
      fetchFn,
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(shortRun?.isDaylight).toBe(true);
    expect(shortRun?.goldenHourMinutes).toBe(30);

    // 3-hour ride starting in the same hour finishes 2h10m after sunset -> not daylight
    const longRide = await fetchActivityWeather({
      startLatLng: [40.71, -74.01],
      startDateIso: new Date(startMs + 5 * 60_000).toISOString(),
      elapsedTimeSeconds: 3 * 3600,
      fetchFn,
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(longRide?.isDaylight).toBe(false);
    expect(longRide?.goldenHourMinutes).toBeUndefined();
    expect(longRide?.tempC).toBe(19);
  });

  it("returns undefined when hourly time series has no matching hour", async () => {
    const startDate = new Date("2026-06-15T14:30:00.000Z");
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("air-quality-api.open-meteo.com")) {
        return jsonResponse({
          hourly: {
            time: ["2026-06-15T00:00"],
            us_aqi: [99],
          },
        });
      }
      return jsonResponse({
        hourly: {
          time: ["2026-06-15T00:00", "2026-06-15T01:00"],
          temperature_2m: [5, 6],
          wind_speed_10m: [8, 9],
          weather_code: [0, 0],
        },
      });
    }) as unknown as typeof fetch;

    const result = await fetchActivityWeather({
      startLatLng: [37.77, -122.42],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 1800,
      fetchFn,
    });
    expect(result).toBeUndefined();
  });

  it("omits AQI when air quality response lacks the matching hour instead of falling back to index 0", async () => {
    const startDate = new Date("2026-06-15T14:30:00.000Z");
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("air-quality-api.open-meteo.com")) {
        return jsonResponse({
          hourly: {
            time: ["2026-06-15T00:00"],
            us_aqi: [150],
          },
        });
      }
      return jsonResponse({
        hourly: {
          time: ["2026-06-15T14:00"],
          temperature_2m: [20],
          wind_speed_10m: [10],
          weather_code: [0],
        },
      });
    }) as unknown as typeof fetch;

    const result = await fetchActivityWeather({
      startLatLng: [37.77, -122.42],
      startDateIso: startDate.toISOString(),
      elapsedTimeSeconds: 1800,
      fetchFn,
    });
    expect(result?.tempC).toBe(20);
    expect(result?.aqi).toBeUndefined();
  });
});
