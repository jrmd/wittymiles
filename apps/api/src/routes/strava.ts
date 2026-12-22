import { createHash, createHmac, randomInt } from "node:crypto";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { and, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import {
  DEFAULT_FREE_PROFILE,
  DEFAULT_GOALS,
  TRIAL_DURATION_DAYS,
  computeEntitlement,
  computePacingBreakdownFromStreams,
  computeTerrainSplitsFromStreams,
  splitManagedDescription,
  spruceActivity,
  type ActivityInput,
  type ActivityWeather,
  type PlanTier,
  type SpruceProfile,
} from "@wittymiles/shared";
import { db, isDatabaseConfigured, schema } from "../db/index";
import { normalizeSubscriptionStatus } from "./billing";
import { dbRowToSpruceProfile } from "./profile";
import {
  getAuthenticatedSession,
  getSessionSecret,
  safeEqualStrings,
  setOAuthStateCookie,
  setSessionCookie,
  verifyAndClearOAuthState,
} from "../services/session";
import {
  STRAVA_MISSING_ENV_VARS,
  STRAVA_OAUTH_SCOPE,
  StravaApiError,
  buildStravaAuthUrl,
  exchangeStravaCode,
  fetchStravaActivity,
  fetchStravaAthlete,
  fetchStravaRecentActivities,
  refreshStravaToken,
  updateStravaActivity,
  type StravaDetailedActivity,
  type StravaTokenResponse,
} from "../services/strava";
import { fetchPeaksCrossed } from "../services/peaks";
import {
  computeStreakFromDates,
  fetchStravaActivityStreams,
  fetchStravaAthleteStats,
  fetchStravaGear,
  pickYtdTotalsForSport,
  type StravaAthleteStats,
  type StravaGearSummary,
  type StravaStreamSet,
} from "../services/strava-enrichment";
import { fetchActivityWeather } from "../services/weather";

const StravaWebhookSchema = z.object({
  object_type: z.enum(["activity", "athlete"]),
  object_id: z.number().int().positive(),
  aspect_type: z.enum(["create", "update", "delete"]),
  owner_id: z.number().int().positive(),
  subscription_id: z.number().int().nonnegative(),
  event_time: z.number().int().optional(),
  updates: z.record(z.unknown()).default({}),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function hashDescription(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function isSelfEchoUpdate(params: {
  existingSprucedTitle: string;
  existingSportType: string;
  existingLastWrittenDescriptionHash: string | null;
  updatedTitle: string | null;
  updatedType: string | null;
  updatedDescription: string | null | undefined;
}): boolean {
  const titleMatches =
    !params.updatedTitle || params.updatedTitle === params.existingSprucedTitle;
  const typeMatches =
    !params.updatedType || params.updatedType === params.existingSportType;

  if (
    params.existingLastWrittenDescriptionHash &&
    typeof params.updatedDescription === "string"
  ) {
    const incomingHash = hashDescription(params.updatedDescription);
    if (incomingHash !== params.existingLastWrittenDescriptionHash) {
      return false;
    }
    return Boolean(titleMatches && typeMatches);
  }

  return Boolean(params.updatedTitle && titleMatches && typeMatches);
}

export interface LocalActivityRollupRow {
  stravaActivityId: number;
  distanceMeters: number;
  movingTimeSeconds: number;
  elevationGainMeters: number;
  activityStartedAt: Date | null;
  createdAt: Date;
}

export interface LocalActivityRollups {
  dailyDistanceBeforeMeters: number;
  dailyActiveMinutesBefore: number;
  mtdDistanceMeters: number;
  mtdMinutes: number;
  mtdElevationGainMeters: number;
  ytdDistanceMeters: number;
  ytdMinutes: number;
  ytdElevationGainMeters: number;
  ytdActivityCount: number;
  lastYearSameDayDistanceMeters?: number;
  lastYearYtdDistanceMeters?: number;
  streakDays: number;
  streakRestDaysUsed: number;
}

function toDateKey(value: Date | string): string {
  if (typeof value === "string") {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
    if (match?.[1]) {
      return match[1];
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString().slice(0, 10)
      : parsed.toISOString().slice(0, 10);
  }
  return Number.isNaN(value.getTime())
    ? new Date().toISOString().slice(0, 10)
    : value.toISOString().slice(0, 10);
}

function parseActivityStartedAt(startDateIso: string): Date | null {
  const parsed = new Date(startDateIso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getStartOfPriorYear(referenceDate: Date = new Date()): Date {
  return new Date(Date.UTC(referenceDate.getUTCFullYear() - 1, 0, 1, 0, 0, 0, 0));
}

function buildRollupWindowCondition(startOfPriorYear: Date) {
  return or(
    gte(schema.activitySpruces.activityStartedAt, startOfPriorYear),
    and(
      isNull(schema.activitySpruces.activityStartedAt),
      gte(schema.activitySpruces.createdAt, startOfPriorYear),
    ),
  );
}

export function aggregateLocalRollups(params: {
  rows: LocalActivityRollupRow[];
  currentActivityId: number;
  currentActivity: Pick<
    ActivityInput,
    "distanceMeters" | "movingTimeSeconds" | "totalElevationGainMeters" | "startDateIso"
  >;
  restDaysPerWeek?: number;
}): LocalActivityRollups {
  const { rows, currentActivityId, currentActivity, restDaysPerWeek = 0 } = params;
  const todayDateKey = toDateKey(currentActivity.startDateIso);
  const currentStartMs =
    parseActivityStartedAt(currentActivity.startDateIso)?.getTime() ?? NaN;
  const currentYear = Number(todayDateKey.slice(0, 4));
  const currentYearPrefix = `${todayDateKey.slice(0, 4)}-`;
  const currentMonthPrefix = `${todayDateKey.slice(0, 7)}-`;
  const currentMonthDay = todayDateKey.slice(5);
  const lastYearPrefix = `${currentYear - 1}-`;
  const lastYearSameDayKey = `${currentYear - 1}-${currentMonthDay}`;

  let dailyDistanceBeforeMeters = 0;
  let dailyActiveSecondsBefore = 0;
  let mtdDistanceMeters = currentActivity.distanceMeters;
  let mtdSeconds = currentActivity.movingTimeSeconds;
  let mtdElevationGainMeters = currentActivity.totalElevationGainMeters;
  let ytdDistanceMeters = currentActivity.distanceMeters;
  let ytdSeconds = currentActivity.movingTimeSeconds;
  let ytdElevationGainMeters = currentActivity.totalElevationGainMeters;
  let ytdActivityCount = 1;

  let hasLastYearSameDay = false;
  let lastYearSameDayDistanceMeters = 0;
  let hasLastYearYtd = false;
  let lastYearYtdDistanceMeters = 0;

  const activityDateKeys: string[] = [todayDateKey];

  for (const row of rows) {
    if (row.stravaActivityId === currentActivityId) {
      continue;
    }
    const rowDateKey = toDateKey(row.activityStartedAt ?? row.createdAt);
    const distance = Math.max(0, row.distanceMeters || 0);
    const movingSeconds = Math.max(0, row.movingTimeSeconds || 0);
    const elevation = Math.max(0, row.elevationGainMeters || 0);

    activityDateKeys.push(rowDateKey);

    if (rowDateKey === todayDateKey) {
      const rowStartMs = row.activityStartedAt
        ? row.activityStartedAt.getTime()
        : NaN;
      const isAfterCurrent =
        Number.isFinite(currentStartMs) &&
        Number.isFinite(rowStartMs) &&
        rowStartMs > currentStartMs;
      if (!isAfterCurrent) {
        dailyDistanceBeforeMeters += distance;
        dailyActiveSecondsBefore += movingSeconds;
      }
    }

    if (rowDateKey.startsWith(currentMonthPrefix) && rowDateKey <= todayDateKey) {
      mtdDistanceMeters += distance;
      mtdSeconds += movingSeconds;
      mtdElevationGainMeters += elevation;
    }

    if (rowDateKey.startsWith(currentYearPrefix) && rowDateKey <= todayDateKey) {
      ytdDistanceMeters += distance;
      ytdSeconds += movingSeconds;
      ytdElevationGainMeters += elevation;
      ytdActivityCount += 1;
    }

    if (rowDateKey.startsWith(lastYearPrefix)) {
      const rowMonthDay = rowDateKey.slice(5);
      if (rowMonthDay <= currentMonthDay) {
        hasLastYearYtd = true;
        lastYearYtdDistanceMeters += distance;
      }
      if (rowDateKey === lastYearSameDayKey) {
        hasLastYearSameDay = true;
        lastYearSameDayDistanceMeters += distance;
      }
    }
  }

  const streak = computeStreakFromDates({
    activityDateKeys,
    todayDateKey,
    restDaysPerWeek,
  });

  return {
    dailyDistanceBeforeMeters,
    dailyActiveMinutesBefore: Math.round(dailyActiveSecondsBefore / 60),
    mtdDistanceMeters,
    mtdMinutes: Math.round(mtdSeconds / 60),
    mtdElevationGainMeters,
    ytdDistanceMeters,
    ytdMinutes: Math.round(ytdSeconds / 60),
    ytdElevationGainMeters,
    ytdActivityCount,
    ...(hasLastYearSameDay ? { lastYearSameDayDistanceMeters } : {}),
    ...(hasLastYearYtd ? { lastYearYtdDistanceMeters } : {}),
    streakDays: streak.streakDays,
    streakRestDaysUsed: streak.restDaysUsed,
  };
}

export function buildEnrichedActivityInput(params: {
  activity: ActivityInput;
  weather?: ActivityWeather;
  streams?: StravaStreamSet;
  peaksCrossed?: string[];
  gear?: StravaGearSummary;
  athleteStats?: StravaAthleteStats;
  rollups?: LocalActivityRollups;
}): ActivityInput {
  const { activity, weather, streams, peaksCrossed, gear, athleteStats, rollups } = params;

  const streamTerrain = streams
    ? computeTerrainSplitsFromStreams({
        time: streams.time,
        altitude: streams.altitude,
        distance: streams.distance,
      })
    : undefined;

  const uniquePeaks = Array.from(new Set(peaksCrossed ?? [])).slice(0, 10);
  const terrainSplits =
    streamTerrain || uniquePeaks.length > 0
      ? {
          climbTimeSeconds: streamTerrain?.climbTimeSeconds ?? 0,
          descentTimeSeconds: streamTerrain?.descentTimeSeconds ?? 0,
          flatTimeSeconds: streamTerrain?.flatTimeSeconds ?? 0,
          peaksCrossed: uniquePeaks,
        }
      : activity.terrainSplits;

  const pacingBreakdown = streams
    ? (computePacingBreakdownFromStreams(
        {
          time: streams.time,
          velocity_smooth: streams.velocity_smooth,
          moving: streams.moving,
        },
        activity.sportType,
      ) ?? activity.pacingBreakdown)
    : activity.pacingBreakdown;

  const stravaYtd = pickYtdTotalsForSport(athleteStats, activity.sportType);

  const ytdDistanceMeters =
    stravaYtd?.distance ?? rollups?.ytdDistanceMeters ?? activity.ytdDistanceMeters;
  const ytdMinutes =
    stravaYtd !== undefined
      ? Math.round(stravaYtd.moving_time / 60)
      : (rollups?.ytdMinutes ?? activity.ytdMinutes);
  const ytdElevationGainMeters =
    stravaYtd?.elevation_gain ??
    rollups?.ytdElevationGainMeters ??
    activity.ytdElevationGainMeters;
  const ytdActivityCount =
    stravaYtd?.count ?? rollups?.ytdActivityCount ?? activity.ytdActivityCount;

  const existingProse =
    activity.existingDescription !== undefined
      ? splitManagedDescription(activity.existingDescription).userProse || undefined
      : undefined;

  return {
    ...activity,
    existingDescription: existingProse,
    weather: weather ?? activity.weather,
    terrainSplits,
    pacingBreakdown,
    gearName: gear?.name ?? activity.gearName,
    gearDistanceMeters: gear?.distanceMeters ?? activity.gearDistanceMeters,
    dailyDistanceBeforeMeters:
      rollups?.dailyDistanceBeforeMeters ?? activity.dailyDistanceBeforeMeters,
    dailyActiveMinutesBefore:
      rollups?.dailyActiveMinutesBefore ?? activity.dailyActiveMinutesBefore,
    mtdDistanceMeters: rollups?.mtdDistanceMeters ?? activity.mtdDistanceMeters,
    mtdMinutes: rollups?.mtdMinutes ?? activity.mtdMinutes,
    mtdElevationGainMeters:
      rollups?.mtdElevationGainMeters ?? activity.mtdElevationGainMeters,
    ytdDistanceMeters,
    ytdMinutes,
    ytdElevationGainMeters,
    ytdActivityCount,
    lastYearSameDayDistanceMeters:
      rollups?.lastYearSameDayDistanceMeters ?? activity.lastYearSameDayDistanceMeters,
    lastYearYtdDistanceMeters:
      rollups?.lastYearYtdDistanceMeters ?? activity.lastYearYtdDistanceMeters,
    streakDays: rollups?.streakDays ?? activity.streakDays,
    streakRestDaysUsed: rollups?.streakRestDaysUsed ?? activity.streakRestDaysUsed,
  };
}

export function hashStravaAthleteId(athleteId: number): string {
  const key = process.env.ATHLETE_HASH_SECRET?.trim() || getSessionSecret();
  return createHmac("sha256", key)
    .update(`wittymiles:strava-athlete:v1:${athleteId}`, "utf8")
    .digest("hex");
}

export function resolveTrialGrant(
  prior: { trialStartsAt: Date; trialEndsAt: Date } | null,
  now: Date = new Date(),
): {
  plan: PlanTier;
  subscriptionStatus: "trialing" | "free";
  trialStartsAt: Date;
  trialEndsAt: Date;
  shouldRecordRedemption: boolean;
} {
  if (!prior) {
    return {
      plan: "pro",
      subscriptionStatus: "trialing",
      trialStartsAt: now,
      trialEndsAt: new Date(now.getTime() + TRIAL_DURATION_DAYS * 86_400_000),
      shouldRecordRedemption: true,
    };
  }

  if (prior.trialEndsAt.getTime() > now.getTime()) {
    return {
      plan: "pro",
      subscriptionStatus: "trialing",
      trialStartsAt: prior.trialStartsAt,
      trialEndsAt: prior.trialEndsAt,
      shouldRecordRedemption: false,
    };
  }

  return {
    plan: "free",
    subscriptionStatus: "free",
    trialStartsAt: prior.trialStartsAt,
    trialEndsAt: prior.trialEndsAt,
    shouldRecordRedemption: false,
  };
}

function getAppBaseUrl(): string {
  return (process.env.APP_URL?.trim() || "https://wittymiles.com").replace(/\/+$/, "");
}

function getDefaultRedirectUri(): string {
  return (
    process.env.STRAVA_REDIRECT_URI?.trim() ||
    "https://api.wittymiles.com/api/strava/auth/callback"
  );
}

function getMissingStravaEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.STRAVA_CLIENT_ID?.trim()) missing.push("STRAVA_CLIENT_ID");
  if (!process.env.STRAVA_CLIENT_SECRET?.trim()) missing.push("STRAVA_CLIENT_SECRET");
  if (!process.env.STRAVA_REDIRECT_URI?.trim()) missing.push("STRAVA_REDIRECT_URI");
  return missing;
}

function wantsJson(c: { req: { query: (name: string) => string | undefined; header: (name: string) => string | undefined } }): boolean {
  if (c.req.query("format") === "json") return true;
  const accept = c.req.header("accept") ?? "";
  return accept.includes("application/json") && !accept.includes("text/html");
}

function mapStravaActivityToInput(activity: StravaDetailedActivity): ActivityInput {
  return {
    name: activity.name,
    sportType: activity.sport_type ?? activity.type ?? "Ride",
    distanceMeters: Math.max(0, activity.distance ?? 0),
    movingTimeSeconds: Math.max(0, activity.moving_time ?? 0),
    elapsedTimeSeconds: Math.max(0, activity.elapsed_time ?? activity.moving_time ?? 0),
    totalElevationGainMeters: Math.max(0, activity.total_elevation_gain ?? 0),
    maxSpeedMps: Math.max(0, activity.max_speed ?? 0),
    averageSpeedMps: Math.max(0, activity.average_speed ?? 0),
    calories:
      activity.calories !== undefined && activity.calories >= 0
        ? activity.calories
        : undefined,
    averageHeartrate:
      activity.average_heartrate !== undefined && activity.average_heartrate > 0
        ? activity.average_heartrate
        : undefined,
    startDateIso:
      activity.start_date_local ?? activity.start_date ?? new Date().toISOString(),
    existingDescription: activity.description ?? undefined,
  };
}

function parseExpectedSubscriptionId(): number | null {
  const raw = process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID?.trim();
  if (!raw || !/^\d+$/.test(raw)) return null;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function verifyWebhookSecret(c: Context): {
  configured: boolean;
  valid: boolean;
} {
  const expectedSecret = process.env.STRAVA_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) {
    return { configured: false, valid: true };
  }
  const supplied =
    c.req.param("secret")?.trim() || c.req.query("token")?.trim() || "";
  return {
    configured: true,
    valid: Boolean(supplied && safeEqualStrings(supplied, expectedSecret)),
  };
}

export async function verifyStravaRevocation(params: {
  accessToken: string;
  refreshToken: string;
  onTokensRefreshed?: (refreshed: StravaTokenResponse) => Promise<void>;
}): Promise<"revoked" | "still_authorized" | "error"> {
  try {
    await fetchStravaAthlete(params.accessToken);
    return "still_authorized";
  } catch (err) {
    if (!(err instanceof StravaApiError) || err.status !== 401) {
      return "error";
    }
  }

  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return "error";
  }

  let refreshed: StravaTokenResponse;
  try {
    refreshed = await refreshStravaToken({
      clientId,
      clientSecret,
      refreshToken: params.refreshToken,
    });
  } catch (err) {
    if (
      err instanceof StravaApiError &&
      (err.status === 400 || err.status === 401)
    ) {
      return "revoked";
    }
    return "error";
  }

  if (params.onTokensRefreshed) {
    await params.onTokensRefreshed(refreshed);
  }

  try {
    await fetchStravaAthlete(refreshed.access_token);
    return "still_authorized";
  } catch (err) {
    if (err instanceof StravaApiError && err.status === 401) {
      return "revoked";
    }
    return "error";
  }
}

async function getValidAccessToken(
  connection: typeof schema.stravaConnections.$inferSelect,
): Promise<
  | { ok: true; accessToken: string }
  | { ok: false; reason: "strava_credentials_missing_for_refresh" }
> {
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAtSec = Math.floor(connection.expiresAt.getTime() / 1000);

  if (expiresAtSec > nowSec + 60) {
    return { ok: true, accessToken: connection.accessToken };
  }

  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return { ok: false, reason: "strava_credentials_missing_for_refresh" };
  }

  const refreshed = await refreshStravaToken({
    clientId,
    clientSecret,
    refreshToken: connection.refreshToken,
  });

  await db
    .update(schema.stravaConnections)
    .set({
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      expiresAt: new Date(refreshed.expires_at * 1000),
      updatedAt: new Date(),
    })
    .where(eq(schema.stravaConnections.id, connection.id));

  return { ok: true, accessToken: refreshed.access_token };
}

export const stravaRoutes = new Hono();

stravaRoutes.get("/status/:userId", async (c) => {
  const paramUserId = c.req.param("userId");
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  const configured = Boolean(clientId && clientSecret);
  const writeEnabled = process.env.STRAVA_WRITE_ENABLED === "true";
  const redirectUri = getDefaultRedirectUri();
  const missingEnv = getMissingStravaEnv();

  if (paramUserId === "demo") {
    return c.json({
      userId: "demo",
      configured,
      writeEnabled,
      redirectUri,
      missingEnv,
      connected: false,
      athlete: null,
      scope: null,
    });
  }

  let userId: string;
  if (paramUserId === "me") {
    const session = await getAuthenticatedSession(c);
    if (!session) {
      return c.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        401,
      );
    }
    userId = session.userId;
  } else {
    if (!isUuid(paramUserId)) {
      return c.json(
        { error: "Invalid userId; expected 'me', UUID, or 'demo'", code: "INVALID_USER_ID" },
        400,
      );
    }
    const session = await getAuthenticatedSession(c);
    if (!session) {
      return c.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        401,
      );
    }
    if (session.userId !== paramUserId) {
      return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);
    }
    userId = paramUserId;
  }

  if (!isDatabaseConfigured()) {
    return c.json({
      userId,
      configured,
      writeEnabled,
      redirectUri,
      missingEnv,
      connected: false,
      athlete: null,
      scope: null,
    });
  }

  const [connection] = await db
    .select({
      athleteId: schema.stravaConnections.athleteId,
      scope: schema.stravaConnections.scope,
      athleteSummary: schema.stravaConnections.athleteSummary,
    })
    .from(schema.stravaConnections)
    .where(eq(schema.stravaConnections.userId, userId))
    .limit(1);

  if (!connection) {
    return c.json({
      userId,
      configured,
      writeEnabled,
      redirectUri,
      missingEnv,
      connected: false,
      athlete: null,
      scope: null,
    });
  }

  const summary = connection.athleteSummary ?? {};
  const athleteName =
    typeof summary.name === "string" && summary.name.trim().length > 0
      ? summary.name.trim()
      : `Athlete ${connection.athleteId}`;

  return c.json({
    userId,
    configured,
    writeEnabled,
    redirectUri,
    missingEnv,
    connected: true,
    athlete: {
      id: connection.athleteId,
      name: athleteName,
      username: typeof summary.username === "string" ? summary.username : null,
      profile: typeof summary.profile === "string" ? summary.profile : null,
    },
    scope: connection.scope || null,
  });
});

stravaRoutes.get("/auth/url", (c) => {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return c.json(
      {
        error: "Strava credentials not configured",
        setupRequired: [...STRAVA_MISSING_ENV_VARS],
      },
      503,
    );
  }

  const redirectUri = getDefaultRedirectUri();
  const state = setOAuthStateCookie(c);

  const url = buildStravaAuthUrl({
    clientId,
    redirectUri,
    state,
    scope: STRAVA_OAUTH_SCOPE,
  });

  return c.json({
    url,
    scope: STRAVA_OAUTH_SCOPE,
  });
});

stravaRoutes.get("/auth/callback", async (c) => {
  const appBaseUrl = getAppBaseUrl();
  const returnJson = wantsJson(c);

  const stateParam = c.req.query("state");
  if (!verifyAndClearOAuthState(c, stateParam)) {
    if (!returnJson) {
      return c.redirect(`${appBaseUrl}/dashboard?auth=error`, 302);
    }
    return c.json(
      {
        error: "Invalid OAuth state parameter",
        code: "INVALID_OAUTH_STATE",
      },
      400,
    );
  }

  const errorParam = c.req.query("error");
  if (errorParam) {
    if (!returnJson) {
      return c.redirect(
        `${appBaseUrl}/dashboard?auth=denied&reason=${encodeURIComponent(errorParam)}`,
        302,
      );
    }
    return c.json(
      {
        error: `Strava authorization denied: ${errorParam}`,
        code: "STRAVA_AUTH_DENIED",
      },
      400,
    );
  }

  const code = c.req.query("code")?.trim();
  if (!code) {
    if (!returnJson) {
      return c.redirect(`${appBaseUrl}/dashboard?auth=error`, 302);
    }
    return c.json(
      {
        error: "Missing OAuth authorization code",
        code: "MISSING_CODE",
      },
      400,
    );
  }

  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return c.json(
      {
        error: "Strava credentials not configured",
        setupRequired: [...STRAVA_MISSING_ENV_VARS],
      },
      503,
    );
  }

  let tokenData;
  try {
    tokenData = await exchangeStravaCode({ clientId, clientSecret, code });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "strava_token_exchange_failed",
        message: err instanceof Error ? err.message : String(err),
      }),
    );
    if (!returnJson) {
      return c.redirect(`${appBaseUrl}/dashboard?auth=error`, 302);
    }
    return c.json(
      {
        error: "Failed to exchange Strava authorization code",
        code: "STRAVA_TOKEN_EXCHANGE_FAILED",
      },
      502,
    );
  }

  const athlete = tokenData.athlete;

  if (!athlete?.id) {
    if (!returnJson) {
      return c.redirect(`${appBaseUrl}/dashboard?auth=error`, 302);
    }
    return c.json(
      {
        error: "Strava token response missing athlete metadata",
        code: "STRAVA_INVALID_RESPONSE",
      },
      502,
    );
  }

  const displayName = [athlete.firstname, athlete.lastname]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();

  const athleteName = displayName || athlete.username || `Athlete ${athlete.id}`;
  const athleteSummary: Record<string, unknown> = {
    id: athlete.id,
    name: athleteName,
    username: athlete.username ?? null,
    city: athlete.city ?? null,
    state: athlete.state ?? null,
    country: athlete.country ?? null,
    profile: athlete.profile ?? null,
  };

  if (!isDatabaseConfigured()) {
    return c.json({
      ok: true,
      persisted: false,
      athlete: {
        id: athlete.id,
        name: athleteName,
      },
    });
  }

  const athleteId = athlete.id;
  const expiresAt = new Date(tokenData.expires_at * 1000);
  const grantedScope = c.req.query("scope") ?? STRAVA_OAUTH_SCOPE;
  const now = new Date();
  const athleteHash = hashStravaAthleteId(athleteId);

  const [existingConnection] = await db
    .select()
    .from(schema.stravaConnections)
    .where(eq(schema.stravaConnections.athleteId, athleteId))
    .limit(1);

  let userId: string;
  let sessionVersion = 1;

  if (existingConnection) {
    userId = existingConnection.userId;
    await db
      .update(schema.stravaConnections)
      .set({
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        scope: grantedScope,
        athleteSummary,
        updatedAt: now,
      })
      .where(eq(schema.stravaConnections.id, existingConnection.id));

    const [updatedUser] = await db
      .update(schema.users)
      .set({
        displayName: athleteName,
        stravaAthleteId: athleteId,
        stravaAthleteHash: athleteHash,
        updatedAt: now,
      })
      .where(eq(schema.users.id, userId))
      .returning({
        sessionVersion: schema.users.sessionVersion,
        trialStartsAt: schema.users.trialStartsAt,
        trialEndsAt: schema.users.trialEndsAt,
        createdAt: schema.users.createdAt,
      });

    sessionVersion = updatedUser?.sessionVersion ?? 1;

    if (updatedUser) {
      const trialStartsAt = updatedUser.trialStartsAt ?? updatedUser.createdAt;
      const trialEndsAt =
        updatedUser.trialEndsAt ??
        new Date(trialStartsAt.getTime() + TRIAL_DURATION_DAYS * 86_400_000);
      await db
        .insert(schema.trialRedemptions)
        .values({
          athleteHash,
          trialStartsAt,
          trialEndsAt,
        })
        .onConflictDoNothing();
    }
  } else {
    const [existingUser] = await db
      .select({
        id: schema.users.id,
        sessionVersion: schema.users.sessionVersion,
        trialStartsAt: schema.users.trialStartsAt,
        trialEndsAt: schema.users.trialEndsAt,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(
        or(
          eq(schema.users.stravaAthleteId, athleteId),
          eq(schema.users.stravaAthleteHash, athleteHash),
        ),
      )
      .limit(1);

    const defaultEnabledModules = DEFAULT_FREE_PROFILE.modules
      .filter((mod) => mod.enabled)
      .map((mod) => mod.id);

    if (existingUser) {
      userId = existingUser.id;
      sessionVersion = existingUser.sessionVersion;

      await db
        .update(schema.users)
        .set({
          displayName: athleteName,
          stravaAthleteId: athleteId,
          stravaAthleteHash: athleteHash,
          updatedAt: now,
        })
        .where(eq(schema.users.id, userId));

      const trialStartsAt = existingUser.trialStartsAt ?? existingUser.createdAt;
      const trialEndsAt =
        existingUser.trialEndsAt ??
        new Date(trialStartsAt.getTime() + TRIAL_DURATION_DAYS * 86_400_000);
      await db
        .insert(schema.trialRedemptions)
        .values({
          athleteHash,
          trialStartsAt,
          trialEndsAt,
        })
        .onConflictDoNothing();

      await db
        .insert(schema.stravaConnections)
        .values({
          userId,
          athleteId,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt,
          scope: grantedScope,
          athleteSummary,
        })
        .onConflictDoUpdate({
          target: schema.stravaConnections.userId,
          set: {
            athleteId,
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt,
            scope: grantedScope,
            athleteSummary,
            updatedAt: now,
          },
        });
    } else {
      const [priorRedemption] = await db
        .select({
          trialStartsAt: schema.trialRedemptions.trialStartsAt,
          trialEndsAt: schema.trialRedemptions.trialEndsAt,
        })
        .from(schema.trialRedemptions)
        .where(eq(schema.trialRedemptions.athleteHash, athleteHash))
        .limit(1);

      let grant = resolveTrialGrant(priorRedemption ?? null, now);

      if (grant.shouldRecordRedemption) {
        const [insertedRedemption] = await db
          .insert(schema.trialRedemptions)
          .values({
            athleteHash,
            trialStartsAt: grant.trialStartsAt,
            trialEndsAt: grant.trialEndsAt,
          })
          .onConflictDoNothing()
          .returning({
            trialStartsAt: schema.trialRedemptions.trialStartsAt,
            trialEndsAt: schema.trialRedemptions.trialEndsAt,
          });

        if (!insertedRedemption) {
          const [raced] = await db
            .select({
              trialStartsAt: schema.trialRedemptions.trialStartsAt,
              trialEndsAt: schema.trialRedemptions.trialEndsAt,
            })
            .from(schema.trialRedemptions)
            .where(eq(schema.trialRedemptions.athleteHash, athleteHash))
            .limit(1);
          grant = resolveTrialGrant(raced ?? null, now);
        }
      }

      const [createdUser] = await db
        .insert(schema.users)
        .values({
          displayName: athleteName,
          plan: grant.plan,
          subscriptionStatus: grant.subscriptionStatus,
          trialStartsAt: grant.trialStartsAt,
          trialEndsAt: grant.trialEndsAt,
          stravaAthleteId: athleteId,
          stravaAthleteHash: athleteHash,
        })
        .returning({
          id: schema.users.id,
          sessionVersion: schema.users.sessionVersion,
        });

      if (!createdUser) {
        return c.json(
          { error: "Failed to create user record", code: "DB_ERROR" },
          500,
        );
      }

      userId = createdUser.id;
      sessionVersion = createdUser.sessionVersion;

      await db.insert(schema.stravaConnections).values({
        userId,
        athleteId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        scope: grantedScope,
        athleteSummary,
      });
    }

    await db
      .insert(schema.spruceProfiles)
      .values({
        userId,
        enabled: DEFAULT_FREE_PROFILE.enabled,
        tone: DEFAULT_FREE_PROFILE.tone,
        unitSystem: DEFAULT_FREE_PROFILE.unitSystem,
        titleMode: DEFAULT_FREE_PROFILE.titleMode,
        protectCustomTitles: DEFAULT_FREE_PROFILE.protectCustomTitles ?? true,
        modules: defaultEnabledModules,
        moduleConfigs: DEFAULT_FREE_PROFILE.modules.map((mod) =>
          mod.options !== undefined
            ? { id: mod.id, enabled: mod.enabled, options: mod.options }
            : { id: mod.id, enabled: mod.enabled },
        ),
        customFooter: DEFAULT_FREE_PROFILE.customFooter ?? null,
        showWatermark: DEFAULT_FREE_PROFILE.showWatermark ?? true,
        sportFilters: DEFAULT_FREE_PROFILE.sportFilters,
        goals: DEFAULT_GOALS as unknown as Record<string, unknown>,
      })
      .onConflictDoNothing();
  }

  setSessionCookie(c, { userId, athleteId, sessionVersion });

  if (!returnJson) {
    return c.redirect(`${appBaseUrl}/dashboard?auth=connected`, 302);
  }

  return c.json({
    ok: true,
    persisted: true,
    userId,
    athlete: {
      id: athlete.id,
      name: athleteName,
    },
  });
});

function handleWebhookChallenge(c: Context) {
  const secretCheck = verifyWebhookSecret(c);
  if (secretCheck.configured && !secretCheck.valid) {
    return c.json(
      {
        error: "Invalid webhook secret",
        code: "FORBIDDEN",
      },
      403,
    );
  }

  const expectedToken = process.env.STRAVA_WEBHOOK_VERIFY_TOKEN?.trim();
  if (!expectedToken) {
    return c.json(
      {
        error: "Strava webhook verify token not configured",
        code: "WEBHOOK_UNCONFIGURED",
        setupRequired: ["STRAVA_WEBHOOK_VERIFY_TOKEN"],
      },
      503,
    );
  }

  const mode = c.req.query("hub.mode");
  const verifyToken = c.req.query("hub.verify_token");
  const challenge = c.req.query("hub.challenge");

  if (
    mode !== "subscribe" ||
    !verifyToken ||
    !safeEqualStrings(verifyToken, expectedToken)
  ) {
    return c.json(
      {
        error: "Invalid webhook verification token",
        code: "FORBIDDEN",
      },
      403,
    );
  }

  if (!challenge) {
    return c.json(
      {
        error: "Missing hub.challenge parameter",
        code: "BAD_REQUEST",
      },
      400,
    );
  }

  return c.json({ "hub.challenge": challenge }, 200);
}

stravaRoutes.get("/webhook", handleWebhookChallenge);
stravaRoutes.get("/webhook/:secret", handleWebhookChallenge);

async function handleWebhookEvent(c: Context) {
  const secretCheck = verifyWebhookSecret(c);
  const expectedSubscriptionId = parseExpectedSubscriptionId();

  if (!secretCheck.configured && expectedSubscriptionId === null) {
    return c.json(
      {
        error: "Strava webhook authentication not configured",
        code: "WEBHOOK_UNCONFIGURED",
        setupRequired: ["STRAVA_WEBHOOK_SUBSCRIPTION_ID"],
      },
      503,
    );
  }

  if (secretCheck.configured && !secretCheck.valid) {
    return c.json({ error: "Invalid webhook secret", code: "FORBIDDEN" }, 403);
  }

  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = StravaWebhookSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "Invalid Strava webhook payload",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      400,
    );
  }

  const event = parsed.data;
  if (
    expectedSubscriptionId !== null &&
    event.subscription_id !== expectedSubscriptionId
  ) {
    return c.json(
      { error: "Invalid Strava webhook subscription ID", code: "FORBIDDEN" },
      403,
    );
  }

  const dbReady = isDatabaseConfigured();

  // Handle athlete deauthorization BEFORE persisting any webhook_events row
  // so no data belonging to the disconnected athlete is retained.
  if (
    event.object_type === "athlete" &&
    String(event.updates?.authorized) === "false"
  ) {
    if (event.object_id !== event.owner_id) {
      return c.json(
        {
          error: "Invalid athlete deauthorization event",
          code: "INVALID_DEAUTH_EVENT",
        },
        400,
      );
    }

    if (dbReady) {
      const [connection] = await db
        .select()
        .from(schema.stravaConnections)
        .where(eq(schema.stravaConnections.athleteId, event.owner_id))
        .limit(1);

      if (!connection) {
        return c.json({
          ok: true,
          status: "ignored",
          reason: "athlete_not_connected",
          athleteId: event.owner_id,
          dataRemoved: false,
        });
      }

      const revocation = await verifyStravaRevocation({
        accessToken: connection.accessToken,
        refreshToken: connection.refreshToken,
        onTokensRefreshed: async (refreshed) => {
          await db
            .update(schema.stravaConnections)
            .set({
              accessToken: refreshed.access_token,
              refreshToken: refreshed.refresh_token,
              expiresAt: new Date(refreshed.expires_at * 1000),
              updatedAt: new Date(),
            })
            .where(eq(schema.stravaConnections.id, connection.id));
        },
      });

      if (revocation === "still_authorized") {
        return c.json(
          {
            error: "Athlete authorization is still active on Strava",
            code: "DEAUTH_VERIFICATION_FAILED",
          },
          403,
        );
      }

      if (revocation === "error") {
        return c.json(
          {
            error: "Unable to verify deauthorization with Strava",
            code: "STRAVA_VERIFICATION_UNAVAILABLE",
          },
          502,
        );
      }

      const athleteHash = hashStravaAthleteId(event.owner_id);

      const affectedUsers = await db
        .select({
          id: schema.users.id,
          stripeCustomerId: schema.users.stripeCustomerId,
          trialStartsAt: schema.users.trialStartsAt,
          trialEndsAt: schema.users.trialEndsAt,
          createdAt: schema.users.createdAt,
        })
        .from(schema.users)
        .where(
          or(
            eq(schema.users.stravaAthleteId, event.owner_id),
            eq(schema.users.stravaAthleteHash, athleteHash),
          ),
        );

      const connectionRows = await db
        .select({ userId: schema.stravaConnections.userId })
        .from(schema.stravaConnections)
        .where(eq(schema.stravaConnections.athleteId, event.owner_id));

      const userIdSet = new Set<string>(affectedUsers.map((u) => u.id));
      for (const row of connectionRows) {
        userIdSet.add(row.userId);
      }

      // Delete Strava OAuth tokens and all webhook payloads for this athlete
      await db
        .delete(schema.stravaConnections)
        .where(eq(schema.stravaConnections.athleteId, event.owner_id));

      await db
        .delete(schema.webhookEvents)
        .where(eq(schema.webhookEvents.ownerId, event.owner_id));

      // Purge all stored Strava activity data and either delete the user
      // (cascading spruce_profiles) or scrub Strava identity if Stripe billing exists.
      for (const userId of userIdSet) {
        await db
          .delete(schema.activitySpruces)
          .where(eq(schema.activitySpruces.userId, userId));

        const userRow = affectedUsers.find((u) => u.id === userId) ??
          (
            await db
              .select({
                id: schema.users.id,
                stripeCustomerId: schema.users.stripeCustomerId,
                trialStartsAt: schema.users.trialStartsAt,
                trialEndsAt: schema.users.trialEndsAt,
                createdAt: schema.users.createdAt,
              })
              .from(schema.users)
              .where(
                or(
                  eq(schema.users.id, userId),
                  eq(schema.users.stravaAthleteId, event.owner_id),
                  eq(schema.users.stravaAthleteHash, athleteHash),
                ),
              )
              .limit(1)
          )[0];

        if (!userRow) continue;

        const trialStartsAt = userRow.trialStartsAt ?? userRow.createdAt;
        const trialEndsAt =
          userRow.trialEndsAt ??
          new Date(trialStartsAt.getTime() + TRIAL_DURATION_DAYS * 86_400_000);
        await db
          .insert(schema.trialRedemptions)
          .values({
            athleteHash,
            trialStartsAt,
            trialEndsAt,
          })
          .onConflictDoNothing();

        if (!userRow.stripeCustomerId) {
          await db.delete(schema.users).where(eq(schema.users.id, userRow.id));
        } else {
          await db
            .update(schema.users)
            .set({
              stravaAthleteId: null,
              stravaAthleteHash: athleteHash,
              displayName: "Disconnected Account",
              sessionVersion: sql`${schema.users.sessionVersion} + 1`,
              updatedAt: new Date(),
            })
            .where(eq(schema.users.id, userRow.id));
        }
      }
    }

    return c.json({
      ok: true,
      status: "deauthorized",
      athleteId: event.owner_id,
      dataRemoved: dbReady,
    });
  }

  let webhookEventId: string | null = null;

  if (dbReady) {
    try {
      const [inserted] = await db
        .insert(schema.webhookEvents)
        .values({
          objectType: event.object_type,
          objectId: event.object_id,
          aspectType: event.aspect_type,
          ownerId: event.owner_id,
          subscriptionId: event.subscription_id,
          updates: event.updates,
          payload: event,
          status: "received",
        })
        .returning({ id: schema.webhookEvents.id });
      webhookEventId = inserted?.id ?? null;
    } catch (err) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "webhook_event_persist_failed",
          message: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  }

  const markEventStatus = async (status: string, errorMessage?: string) => {
    if (!dbReady || !webhookEventId) return;
    try {
      await db
        .update(schema.webhookEvents)
        .set({
          status,
          errorMessage: errorMessage ?? null,
          processedAt: new Date(),
        })
        .where(eq(schema.webhookEvents.id, webhookEventId));
    } catch {
      // Non-fatal bookkeeping error
    }
  };

  if (event.object_type === "activity" && event.aspect_type === "delete") {
    if (!dbReady) {
      return c.json({
        ok: true,
        status: "deleted",
        stravaActivityId: event.object_id,
      });
    }

    const [connection] = await db
      .select()
      .from(schema.stravaConnections)
      .where(eq(schema.stravaConnections.athleteId, event.owner_id))
      .limit(1);

    if (!connection) {
      await markEventStatus("skipped", "athlete_not_connected");
      return c.json({
        ok: true,
        status: "skipped",
        reason: "athlete_not_connected",
        athleteId: event.owner_id,
      });
    }

    const [existingSpruce] = await db
      .select({ id: schema.activitySpruces.id })
      .from(schema.activitySpruces)
      .where(
        and(
          eq(schema.activitySpruces.stravaActivityId, event.object_id),
          eq(schema.activitySpruces.userId, connection.userId),
        ),
      )
      .limit(1);

    if (!existingSpruce) {
      await markEventStatus("ignored", "activity_not_tracked");
      return c.json({
        ok: true,
        status: "ignored",
        reason: "activity_not_tracked",
        stravaActivityId: event.object_id,
      });
    }

    try {
      const tokenResult = await getValidAccessToken(connection);
      if (!tokenResult.ok) {
        await markEventStatus("skipped", tokenResult.reason);
        return c.json({
          ok: true,
          status: "skipped",
          reason: tokenResult.reason,
        });
      }

      await fetchStravaActivity(tokenResult.accessToken, event.object_id);
      await markEventStatus("rejected", "activity_still_exists");
      return c.json(
        {
          error: "Activity still exists on Strava",
          code: "DELETE_VERIFICATION_FAILED",
        },
        403,
      );
    } catch (err) {
      if (!(err instanceof StravaApiError) || err.status !== 404) {
        const message = err instanceof Error ? err.message : String(err);
        await markEventStatus("failed", message);
        return c.json(
          {
            error: "Unable to verify activity deletion with Strava",
            code: "STRAVA_VERIFICATION_UNAVAILABLE",
          },
          502,
        );
      }
    }

    await db
      .delete(schema.activitySpruces)
      .where(
        and(
          eq(schema.activitySpruces.id, existingSpruce.id),
          eq(schema.activitySpruces.userId, connection.userId),
        ),
      );
    await markEventStatus("deleted");
    return c.json({
      ok: true,
      status: "deleted",
      stravaActivityId: event.object_id,
    });
  }

  if (event.object_type === "activity" && event.aspect_type === "update") {
    if (!dbReady) {
      return c.json({
        ok: true,
        status: "received_unconfigured",
        reason: "Database not configured; webhook acknowledged without processing",
      });
    }

    const [connection] = await db
      .select()
      .from(schema.stravaConnections)
      .where(eq(schema.stravaConnections.athleteId, event.owner_id))
      .limit(1);

    if (!connection) {
      await markEventStatus("skipped", "athlete_not_connected");
      return c.json({
        ok: true,
        status: "skipped",
        reason: "athlete_not_connected",
        athleteId: event.owner_id,
      });
    }

    const [existingSpruce] = await db
      .select({
        id: schema.activitySpruces.id,
        sprucedTitle: schema.activitySpruces.sprucedTitle,
        sportType: schema.activitySpruces.sportType,
        lastWrittenDescriptionHash: schema.activitySpruces.lastWrittenDescriptionHash,
      })
      .from(schema.activitySpruces)
      .where(
        and(
          eq(schema.activitySpruces.stravaActivityId, event.object_id),
          eq(schema.activitySpruces.userId, connection.userId),
        ),
      )
      .limit(1);

    if (!existingSpruce) {
      await markEventStatus("ignored", "activity_not_tracked");
      return c.json({
        ok: true,
        status: "ignored",
        reason: "activity_not_tracked",
        stravaActivityId: event.object_id,
      });
    }

    let stravaActivity: StravaDetailedActivity;
    try {
      const tokenResult = await getValidAccessToken(connection);
      if (!tokenResult.ok) {
        await markEventStatus("skipped", tokenResult.reason);
        return c.json({
          ok: true,
          status: "skipped",
          reason: tokenResult.reason,
        });
      }

      stravaActivity = await fetchStravaActivity(
        tokenResult.accessToken,
        event.object_id,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await markEventStatus("failed", message);
      return c.json(
        {
          error: "Unable to fetch authoritative activity from Strava",
          code: "STRAVA_VERIFICATION_UNAVAILABLE",
        },
        502,
      );
    }

    if (
      stravaActivity.athlete?.id !== undefined &&
      stravaActivity.athlete.id !== event.owner_id
    ) {
      await markEventStatus("skipped", "activity_owner_mismatch");
      return c.json({
        ok: true,
        status: "skipped",
        reason: "activity_owner_mismatch",
        stravaActivityId: event.object_id,
      });
    }

    const updatedTitle = stravaActivity.name?.trim() || null;
    const updatedType =
      (stravaActivity.sport_type ?? stravaActivity.type)?.trim() || null;
    const updatedDescription = stravaActivity.description;

    // Self-echo loop guard: ignore webhook fired by our own PUT update
    if (
      isSelfEchoUpdate({
        existingSprucedTitle: existingSpruce.sprucedTitle,
        existingSportType: existingSpruce.sportType,
        existingLastWrittenDescriptionHash: existingSpruce.lastWrittenDescriptionHash,
        updatedTitle,
        updatedType,
        updatedDescription,
      })
    ) {
      await markEventStatus("ignored_self_echo");
      return c.json({
        ok: true,
        status: "ignored_self_echo",
        stravaActivityId: event.object_id,
      });
    }

    const descriptionChanged =
      existingSpruce.lastWrittenDescriptionHash !== null &&
      typeof updatedDescription === "string" &&
      hashDescription(updatedDescription) !== existingSpruce.lastWrittenDescriptionHash;
    const userRemovedManagedBlock =
      descriptionChanged &&
      typeof updatedDescription === "string" &&
      splitManagedDescription(updatedDescription).managedBlock === null;

    if (updatedTitle || updatedType || descriptionChanged) {
      const updates: Partial<typeof schema.activitySpruces.$inferInsert> = {};
      if (updatedTitle) updates.sprucedTitle = updatedTitle;
      if (updatedType) updates.sportType = updatedType;
      if (descriptionChanged && typeof updatedDescription === "string") {
        updates.sprucedDescription = updatedDescription;
        updates.lastWrittenDescriptionHash = hashDescription(updatedDescription);
      }

      if (Object.keys(updates).length > 0) {
        await db
          .update(schema.activitySpruces)
          .set(updates)
          .where(
            and(
              eq(schema.activitySpruces.id, existingSpruce.id),
              eq(schema.activitySpruces.userId, connection.userId),
            ),
          );
      }

      await markEventStatus(
        userRemovedManagedBlock ? "updated_block_removed" : "updated",
      );
      return c.json({
        ok: true,
        status: "updated",
        stravaActivityId: event.object_id,
      });
    }

    await markEventStatus("ignored");
    return c.json({
      ok: true,
      status: "ignored",
      stravaActivityId: event.object_id,
    });
  }

  if (event.object_type !== "activity" || event.aspect_type !== "create") {
    await markEventStatus("ignored");
    return c.json({
      ok: true,
      status: "ignored",
      reason: `Event ${event.object_type}.${event.aspect_type} does not trigger sprucing`,
    });
  }

  if (!dbReady) {
    return c.json({
      ok: true,
      status: "received_unconfigured",
      reason: "Database not configured; webhook acknowledged without processing",
    });
  }

  const stravaActivityId = event.object_id;
  const athleteId = event.owner_id;

  // Look up athlete connection first so idempotency checks are tenant-scoped
  const [connection] = await db
    .select()
    .from(schema.stravaConnections)
    .where(eq(schema.stravaConnections.athleteId, athleteId))
    .limit(1);

  if (!connection) {
    await markEventStatus("skipped", "athlete_not_connected");
    return c.json({
      ok: true,
      status: "skipped",
      reason: "athlete_not_connected",
      athleteId,
    });
  }

  // Atomically claim (userId, stravaActivityId) upfront so concurrent or retried
  // webhooks cannot race on Strava or hit an uncaught unique-constraint 500.
  const [claimedSpruce] = await db
    .insert(schema.activitySpruces)
    .values({
      userId: connection.userId,
      stravaActivityId,
      originalTitle: "",
      sprucedTitle: "",
      originalDescription: "",
      sprucedDescription: "",
      status: "processing",
    })
    .onConflictDoNothing()
    .returning({ id: schema.activitySpruces.id });

  if (!claimedSpruce) {
    await markEventStatus("duplicate");
    return c.json({
      ok: true,
      ignored: true,
      reason: "already_processed",
      stravaActivityId,
    });
  }

  const releaseClaim = () =>
    db
      .delete(schema.activitySpruces)
      .where(eq(schema.activitySpruces.id, claimedSpruce.id))
      .catch(() => undefined);

  let accessToken: string;
  let stravaActivity: StravaDetailedActivity;
  try {
    const tokenResult = await getValidAccessToken(connection);
    if (!tokenResult.ok) {
      await releaseClaim();
      await markEventStatus("skipped", tokenResult.reason);
      return c.json({
        ok: true,
        status: "skipped",
        reason: tokenResult.reason,
      });
    }
    accessToken = tokenResult.accessToken;
    stravaActivity = await fetchStravaActivity(accessToken, stravaActivityId);
  } catch (err) {
    await releaseClaim();
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: "error",
        event: "strava_webhook_fetch_failed",
        stravaActivityId,
        athleteId,
        message,
      }),
    );
    await markEventStatus("failed", message);
    return c.json({
      ok: false,
      status: "failed",
      reason: message,
    });
  }

  if (
    stravaActivity.athlete?.id !== undefined &&
    stravaActivity.athlete.id !== athleteId
  ) {
    await releaseClaim();
    await markEventStatus("skipped", "activity_owner_mismatch");
    return c.json({
      ok: true,
      status: "skipped",
      reason: "activity_owner_mismatch",
      stravaActivityId,
    });
  }

  const activityInput = mapStravaActivityToInput(stravaActivity);
  const startedAt = parseActivityStartedAt(activityInput.startDateIso);

  let plan: PlanTier;
  let profile: SpruceProfile;
  let enriched: Awaited<ReturnType<typeof enrichAndSpruceActivity>>;
  try {
    const resolved = await resolveUserPlanAndProfile(connection.userId);
    plan = resolved.plan;
    profile = resolved.profile;

    if (!profile.enabled) {
      await releaseClaim();
      await markEventStatus("paused", "spruce_profile_disabled");
      return c.json({
        ok: true,
        status: "paused",
        stravaActivityId,
        reason: "spruce_profile_disabled",
      });
    }

    const startOfPriorYear = getStartOfPriorYear(startedAt ?? new Date());
    const localRows = await db
      .select({
        stravaActivityId: schema.activitySpruces.stravaActivityId,
        distanceMeters: schema.activitySpruces.distanceMeters,
        movingTimeSeconds: schema.activitySpruces.movingTimeSeconds,
        elevationGainMeters: schema.activitySpruces.elevationGainMeters,
        activityStartedAt: schema.activitySpruces.activityStartedAt,
        createdAt: schema.activitySpruces.createdAt,
      })
      .from(schema.activitySpruces)
      .where(
        and(
          eq(schema.activitySpruces.userId, connection.userId),
          buildRollupWindowCondition(startOfPriorYear),
        ),
      )
      .catch(() => [] as LocalActivityRollupRow[]);

    enriched = await enrichAndSpruceActivity({
      accessToken,
      athleteId,
      stravaActivity,
      activityInput,
      profile,
      plan,
      localRows,
    });
  } catch (err) {
    await releaseClaim();
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        level: "error",
        event: "strava_webhook_process_failed",
        stravaActivityId,
        athleteId,
        message,
      }),
    );
    await markEventStatus("failed", message);
    return c.json({
      ok: false,
      status: "failed",
      reason: message,
    });
  }

  const { result, writtenDescriptionHash } = enriched;
  const nothingChanged =
    result.modulesApplied.length === 0 &&
    !result.watermarkApplied &&
    result.title === activityInput.name;

  const shouldWrite = process.env.STRAVA_WRITE_ENABLED === "true";
  let resultTitle = activityInput.name;
  let resultDescription = activityInput.existingDescription ?? "";
  let modulesApplied: string[] = [];
  let watermarkApplied = false;
  let finalDescriptionHash: string | null = null;
  let status: "applied" | "dry_run" | "skipped" = "skipped";
  let stravaUpdatedAt: Date | null = null;

  if (!nothingChanged) {
    resultTitle = result.title;
    resultDescription = result.description;
    modulesApplied = result.modulesApplied;
    watermarkApplied = result.watermarkApplied;
    finalDescriptionHash = writtenDescriptionHash;

    if (shouldWrite) {
      try {
        await updateStravaActivity(accessToken, stravaActivityId, {
          name: result.title,
          description: result.description,
        });
        status = "applied";
        stravaUpdatedAt = new Date();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(
          JSON.stringify({
            level: "error",
            event: "strava_webhook_update_failed",
            stravaActivityId,
            athleteId,
            message,
          }),
        );
        await db
          .update(schema.activitySpruces)
          .set({
            originalTitle: activityInput.name,
            sprucedTitle: activityInput.name,
            originalDescription: activityInput.existingDescription ?? "",
            sprucedDescription: activityInput.existingDescription ?? "",
            sportType: activityInput.sportType,
            distanceMeters: Math.round(activityInput.distanceMeters),
            movingTimeSeconds: Math.round(activityInput.movingTimeSeconds),
            elevationGainMeters: Math.round(activityInput.totalElevationGainMeters),
            activityStartedAt: startedAt,
            maxSpeedMps: String(activityInput.maxSpeedMps),
            modulesApplied: [],
            watermarkApplied: false,
            status: "failed",
            errorMessage: message,
          })
          .where(eq(schema.activitySpruces.id, claimedSpruce.id))
          .catch(() => undefined);
        await markEventStatus("failed", message);
        return c.json({
          ok: false,
          status: "failed",
          reason: message,
        });
      }
    } else {
      status = "dry_run";
    }
  }

  await db
    .update(schema.activitySpruces)
    .set({
      originalTitle: activityInput.name,
      sprucedTitle: resultTitle,
      originalDescription: activityInput.existingDescription ?? "",
      sprucedDescription: resultDescription,
      sportType: activityInput.sportType,
      distanceMeters: Math.round(activityInput.distanceMeters),
      movingTimeSeconds: Math.round(activityInput.movingTimeSeconds),
      elevationGainMeters: Math.round(activityInput.totalElevationGainMeters),
      activityStartedAt: startedAt,
      lastWrittenDescriptionHash: finalDescriptionHash,
      maxSpeedMps: String(activityInput.maxSpeedMps),
      modulesApplied,
      watermarkApplied,
      status,
      errorMessage: null,
      stravaUpdatedAt,
    })
    .where(eq(schema.activitySpruces.id, claimedSpruce.id));

  await markEventStatus(status);

  return c.json({
    ok: true,
    status,
    stravaActivityId,
    sprucedTitle: resultTitle,
    watermarkApplied,
  });
}

export function filterUnfetchedRecentActivities(
  recent: StravaDetailedActivity[],
  existingActivityIds: Set<number>,
): StravaDetailedActivity[] {
  return recent
    .filter((item) => item && Number.isSafeInteger(item.id) && item.id > 0 && !existingActivityIds.has(item.id))
    .slice()
    .sort((a, b) => {
      const aTime = new Date(a.start_date ?? a.start_date_local ?? 0).getTime();
      const bTime = new Date(b.start_date ?? b.start_date_local ?? 0).getTime();
      return (Number.isFinite(aTime) ? aTime : 0) - (Number.isFinite(bTime) ? bTime : 0);
    });
}

async function enrichAndSpruceActivity(params: {
  accessToken: string;
  athleteId: number;
  stravaActivity: StravaDetailedActivity;
  activityInput: ActivityInput;
  profile: SpruceProfile;
  plan: PlanTier;
  localRows: LocalActivityRollupRow[];
  cachedAthleteStats?: StravaAthleteStats;
}) {
  const {
    accessToken,
    athleteId,
    stravaActivity,
    activityInput,
    profile,
    plan,
    localRows,
    cachedAthleteStats,
  } = params;
  const stravaActivityId = stravaActivity.id;

  const shouldLookupPeaks = profile.modules.some(
    (mod) =>
      mod.enabled &&
      (mod.id === "elevation_reality_check" || mod.id === "ai_title_sprucer"),
  );

  // Enrich in parallel without ever failing the flow if any provider fails
  const [streams, athleteStats, gear] = await Promise.all([
    fetchStravaActivityStreams(accessToken, stravaActivityId).catch(() => undefined),
    cachedAthleteStats !== undefined
      ? Promise.resolve(cachedAthleteStats)
      : fetchStravaAthleteStats(accessToken, athleteId).catch(() => undefined),
    stravaActivity.gear_id
      ? fetchStravaGear(accessToken, stravaActivity.gear_id).catch(() => undefined)
      : Promise.resolve(undefined),
  ]);

  const [weather, peaksCrossed] = await Promise.all([
    fetchActivityWeather({
      startLatLng: stravaActivity.start_latlng,
      startDateIso: stravaActivity.start_date ?? activityInput.startDateIso,
      elapsedTimeSeconds: activityInput.elapsedTimeSeconds,
      latlngStream: streams?.latlng,
    }).catch(() => undefined),
    shouldLookupPeaks && streams?.latlng && streams.latlng.length >= 2
      ? fetchPeaksCrossed({ latlngStream: streams.latlng }).catch(() => [] as string[])
      : Promise.resolve([] as string[]),
  ]);

  const rollups = aggregateLocalRollups({
    rows: localRows,
    currentActivityId: stravaActivityId,
    currentActivity: activityInput,
    restDaysPerWeek: profile.goals?.streakRestDaysPerWeek ?? 0,
  });

  const enrichedInput = buildEnrichedActivityInput({
    activity: activityInput,
    weather,
    streams,
    peaksCrossed,
    gear,
    athleteStats,
    rollups,
  });

  const result = spruceActivity({
    activity: enrichedInput,
    profile,
    plan,
  });

  return {
    result,
    enrichedInput,
    ytdSource: pickYtdTotalsForSport(athleteStats, activityInput.sportType)
      ? "strava"
      : rollups?.ytdDistanceMeters !== undefined
        ? "local"
        : "activity",
    writtenDescriptionHash: hashDescription(result.description),
  };
}

async function resolveUserPlanAndProfile(userId: string): Promise<{
  plan: PlanTier;
  profile: SpruceProfile;
}> {
  const [userRow] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  const [profileRow] = await db
    .select()
    .from(schema.spruceProfiles)
    .where(eq(schema.spruceProfiles.userId, userId))
    .limit(1);

  const basePlan: PlanTier = userRow?.plan === "pro" ? "pro" : "free";
  const subscriptionStatus = normalizeSubscriptionStatus(
    userRow?.subscriptionStatus,
    userRow ? (basePlan === "pro" ? "active" : "canceled") : "canceled",
  );
  const entitlement = computeEntitlement({
    plan: basePlan,
    subscriptionStatus,
    trialEndsAt: userRow?.trialEndsAt ?? null,
  });
  const plan: PlanTier = entitlement.effectivePlan;
  const profile: SpruceProfile = profileRow
    ? dbRowToSpruceProfile(profileRow)
    : DEFAULT_FREE_PROFILE;

  return { plan, profile };
}

const SyncRecentSchema = z.object({
  limit: z.number().int().min(1).max(25).optional(),
});

const RerunSpruceSchema = z.object({
  reroll: z.boolean().optional(),
  seed: z.number().int().optional(),
  preview: z.boolean().optional(),
});

stravaRoutes.post("/activities/sync", async (c) => {
  const session = await getAuthenticatedSession(c);
  if (!session) {
    return c.json({ error: "Authentication required", code: "UNAUTHORIZED" }, 401);
  }

  let rawBody: unknown = {};
  try {
    const text = await c.req.text();
    rawBody = text.trim() ? JSON.parse(text) : {};
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = SyncRecentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid sync request payload", code: "VALIDATION_ERROR", issues: parsed.error.issues },
      400,
    );
  }

  if (!isDatabaseConfigured()) {
    return c.json({ error: "Database not configured", code: "DB_UNCONFIGURED" }, 503);
  }

  const limit = parsed.data.limit ?? 10;
  const shouldWrite = process.env.STRAVA_WRITE_ENABLED === "true";

  const [connection] = await db
    .select()
    .from(schema.stravaConnections)
    .where(eq(schema.stravaConnections.userId, session.userId))
    .limit(1);

  if (!connection) {
    return c.json({ error: "Strava account not connected", code: "STRAVA_NOT_CONNECTED" }, 400);
  }

  let accessToken: string;
  try {
    const tokenResult = await getValidAccessToken(connection);
    if (!tokenResult.ok) {
      return c.json({ error: "Strava credentials missing for token refresh", code: tokenResult.reason }, 503);
    }
    accessToken = tokenResult.accessToken;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (err instanceof StravaApiError && (err.status === 400 || err.status === 401)) {
      return c.json({ ok: false, error: "STRAVA_REAUTH_REQUIRED", message }, 401);
    }
    return c.json({ ok: false, error: "STRAVA_TOKEN_REFRESH_FAILED", message }, 502);
  }

  const { plan, profile } = await resolveUserPlanAndProfile(session.userId);

  let recent: StravaDetailedActivity[];
  try {
    recent = await fetchStravaRecentActivities(accessToken, limit);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: message, code: "STRAVA_FETCH_FAILED" }, 502);
  }

  const recentIds = recent
    .map((item) => item?.id)
    .filter((id): id is number => Number.isSafeInteger(id) && id > 0);
  const startOfPriorYear = getStartOfPriorYear();
  const rollupWindowCondition = buildRollupWindowCondition(startOfPriorYear);

  const existingRows = await db
    .select({
      stravaActivityId: schema.activitySpruces.stravaActivityId,
      distanceMeters: schema.activitySpruces.distanceMeters,
      movingTimeSeconds: schema.activitySpruces.movingTimeSeconds,
      elevationGainMeters: schema.activitySpruces.elevationGainMeters,
      activityStartedAt: schema.activitySpruces.activityStartedAt,
      createdAt: schema.activitySpruces.createdAt,
    })
    .from(schema.activitySpruces)
    .where(
      and(
        eq(schema.activitySpruces.userId, session.userId),
        recentIds.length > 0
          ? or(
              rollupWindowCondition,
              inArray(schema.activitySpruces.stravaActivityId, recentIds),
            )
          : rollupWindowCondition,
      ),
    );

  const existingIds = new Set(existingRows.map((row) => row.stravaActivityId));
  const missing = filterUnfetchedRecentActivities(recent, existingIds);
  const alreadyIngestedCount = recent.length - missing.length;

  const localRows: LocalActivityRollupRow[] = [...existingRows];
  const athleteStats =
    missing.length > 0 && profile.enabled
      ? await fetchStravaAthleteStats(accessToken, connection.athleteId).catch(() => undefined)
      : undefined;

  const insertedActivities: (typeof schema.activitySpruces.$inferSelect)[] = [];
  let skippedCount = 0;
  let failedCount = 0;
  let rateLimited = false;
  let authExpired = false;
  let abortedReason: "rate_limited" | "auth_expired" | null = null;

  for (const summary of missing) {
    try {
      const stravaActivity = await fetchStravaActivity(accessToken, summary.id);
      if (
        stravaActivity.athlete?.id !== undefined &&
        stravaActivity.athlete.id !== connection.athleteId
      ) {
        skippedCount += 1;
        continue;
      }

      const activityInput = mapStravaActivityToInput(stravaActivity);

      let resultTitle = activityInput.name;
      let resultDescription = activityInput.existingDescription ?? "";
      let modulesApplied: string[] = [];
      let watermarkApplied = false;
      let writtenDescriptionHash: string | null = null;
      let status: "applied" | "dry_run" | "skipped" = "skipped";
      let stravaUpdatedAt: Date | null = null;

      if (profile.enabled) {
        const { result, writtenDescriptionHash: nextHash } =
          await enrichAndSpruceActivity({
            accessToken,
            athleteId: connection.athleteId,
            stravaActivity,
            activityInput,
            profile,
            plan,
            localRows,
            cachedAthleteStats: athleteStats,
          });

        const nothingChanged =
          result.modulesApplied.length === 0 &&
          !result.watermarkApplied &&
          result.title === activityInput.name;

        if (!nothingChanged) {
          resultTitle = result.title;
          resultDescription = result.description;
          modulesApplied = result.modulesApplied;
          watermarkApplied = result.watermarkApplied;
          writtenDescriptionHash = nextHash;

          if (shouldWrite) {
            await updateStravaActivity(accessToken, stravaActivity.id, {
              name: result.title,
              description: result.description,
            });
            status = "applied";
            stravaUpdatedAt = new Date();
          } else {
            status = "dry_run";
          }
        }
      }

      const startedAt = parseActivityStartedAt(activityInput.startDateIso);
      const [inserted] = await db
        .insert(schema.activitySpruces)
        .values({
          userId: session.userId,
          stravaActivityId: stravaActivity.id,
          originalTitle: activityInput.name,
          sprucedTitle: resultTitle,
          originalDescription: activityInput.existingDescription ?? "",
          sprucedDescription: resultDescription,
          sportType: activityInput.sportType,
          distanceMeters: Math.round(activityInput.distanceMeters),
          movingTimeSeconds: Math.round(activityInput.movingTimeSeconds),
          elevationGainMeters: Math.round(activityInput.totalElevationGainMeters),
          activityStartedAt: startedAt,
          lastWrittenDescriptionHash: writtenDescriptionHash,
          maxSpeedMps: String(activityInput.maxSpeedMps),
          modulesApplied,
          watermarkApplied,
          status,
          stravaUpdatedAt,
        })
        .onConflictDoNothing()
        .returning();

      if (inserted) {
        insertedActivities.push(inserted);
        localRows.push({
          stravaActivityId: inserted.stravaActivityId,
          distanceMeters: inserted.distanceMeters,
          movingTimeSeconds: inserted.movingTimeSeconds,
          elevationGainMeters: inserted.elevationGainMeters,
          activityStartedAt: inserted.activityStartedAt,
          createdAt: inserted.createdAt,
        });
        if (status === "skipped") {
          skippedCount += 1;
        }
      }
    } catch (err) {
      failedCount += 1;
      console.error(
        JSON.stringify({
          level: "error",
          event: "strava_recent_sync_item_failed",
          stravaActivityId: summary.id,
          athleteId: connection.athleteId,
          message: err instanceof Error ? err.message : String(err),
        }),
      );
      if (err instanceof StravaApiError && (err.status === 401 || err.status === 429)) {
        if (err.status === 429) {
          rateLimited = true;
          abortedReason = "rate_limited";
        } else {
          authExpired = true;
          abortedReason = "auth_expired";
        }
        break;
      }
    }
  }

  return c.json({
    ok: true,
    fetchedCount: recent.length,
    alreadyIngestedCount,
    ingestedCount: insertedActivities.filter((row) => row.status !== "skipped").length,
    skippedCount,
    failedCount,
    rateLimited,
    authExpired,
    ...(abortedReason ? { abortedReason } : {}),
    writeEnabled: shouldWrite,
    profileEnabled: profile.enabled,
    activities: insertedActivities.reverse(),
  });
});

stravaRoutes.post("/activities/:activityId/rerun", async (c) => {
  const session = await getAuthenticatedSession(c);
  if (!session) {
    return c.json({ error: "Authentication required", code: "UNAUTHORIZED" }, 401);
  }

  const rawId = c.req.param("activityId")?.trim() ?? "";
  if (!/^\d+$/.test(rawId)) {
    return c.json({ error: "Invalid Strava activity ID", code: "INVALID_ACTIVITY_ID" }, 400);
  }
  const stravaActivityId = Number(rawId);
  if (!Number.isSafeInteger(stravaActivityId) || stravaActivityId <= 0) {
    return c.json({ error: "Invalid Strava activity ID", code: "INVALID_ACTIVITY_ID" }, 400);
  }

  let rawBody: unknown = {};
  try {
    const text = await c.req.text();
    rawBody = text.trim() ? JSON.parse(text) : {};
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = RerunSpruceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid rerun request payload", code: "VALIDATION_ERROR", issues: parsed.error.issues },
      400,
    );
  }

  if (!isDatabaseConfigured()) {
    return c.json({ error: "Database not configured", code: "DB_UNCONFIGURED" }, 503);
  }

  const [connection] = await db
    .select()
    .from(schema.stravaConnections)
    .where(eq(schema.stravaConnections.userId, session.userId))
    .limit(1);

  if (!connection) {
    return c.json({ error: "Strava account not connected", code: "STRAVA_NOT_CONNECTED" }, 400);
  }

  let accessToken: string;
  try {
    const tokenResult = await getValidAccessToken(connection);
    if (!tokenResult.ok) {
      return c.json({ error: "Strava credentials missing for token refresh", code: tokenResult.reason }, 503);
    }
    accessToken = tokenResult.accessToken;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (err instanceof StravaApiError && (err.status === 400 || err.status === 401)) {
      return c.json({ ok: false, error: "STRAVA_REAUTH_REQUIRED", message }, 401);
    }
    return c.json({ ok: false, error: "STRAVA_TOKEN_REFRESH_FAILED", message }, 502);
  }

  let stravaActivity: StravaDetailedActivity;
  try {
    stravaActivity = await fetchStravaActivity(accessToken, stravaActivityId);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const statusCode = err instanceof StravaApiError && err.status === 404 ? 404 : 502;
    return c.json({ error: message, code: "STRAVA_FETCH_FAILED" }, statusCode);
  }

  if (
    stravaActivity.athlete?.id !== undefined &&
    stravaActivity.athlete.id !== connection.athleteId
  ) {
    return c.json({ error: "Activity does not belong to this athlete", code: "FORBIDDEN" }, 403);
  }

  const [existingSpruce] = await db
    .select()
    .from(schema.activitySpruces)
    .where(
      and(
        eq(schema.activitySpruces.stravaActivityId, stravaActivityId),
        eq(schema.activitySpruces.userId, session.userId),
      ),
    )
    .limit(1);

  const { plan, profile } = await resolveUserPlanAndProfile(session.userId);
  if (!profile.enabled) {
    return c.json(
      { error: "Spruce pipeline is currently paused in your settings.", code: "PIPELINE_DISABLED" },
      400,
    );
  }

  const activityInput = mapStravaActivityToInput(stravaActivity);

  // If Strava still shows our previously generated title, restore originalTitle
  // so protectCustomTitles lets rerunning generate a fresh title while still
  // protecting titles the athlete manually edited afterward.
  if (
    existingSpruce &&
    stravaActivity.name.trim() === existingSpruce.sprucedTitle.trim() &&
    existingSpruce.originalTitle.trim().length > 0
  ) {
    activityInput.name = existingSpruce.originalTitle;
  }

  const incomingDescription = stravaActivity.description ?? "";
  if (
    existingSpruce &&
    (incomingDescription === existingSpruce.sprucedDescription ||
      (existingSpruce.lastWrittenDescriptionHash !== null &&
        hashDescription(incomingDescription) ===
          existingSpruce.lastWrittenDescriptionHash))
  ) {
    activityInput.existingDescription =
      existingSpruce.originalDescription ?? undefined;
  }

  const shouldReroll = parsed.data.reroll ?? true;
  const roastVariantSeed =
    parsed.data.seed !== undefined
      ? parsed.data.seed
      : shouldReroll
        ? randomInt(1, 1_000_000)
        : undefined;
  if (roastVariantSeed !== undefined) {
    activityInput.roastVariantSeed = roastVariantSeed;
  }

  const startOfPriorYear = getStartOfPriorYear(
    parseActivityStartedAt(activityInput.startDateIso) ?? new Date(),
  );
  const localRows = await db
    .select({
      stravaActivityId: schema.activitySpruces.stravaActivityId,
      distanceMeters: schema.activitySpruces.distanceMeters,
      movingTimeSeconds: schema.activitySpruces.movingTimeSeconds,
      elevationGainMeters: schema.activitySpruces.elevationGainMeters,
      activityStartedAt: schema.activitySpruces.activityStartedAt,
      createdAt: schema.activitySpruces.createdAt,
    })
    .from(schema.activitySpruces)
    .where(
      and(
        eq(schema.activitySpruces.userId, session.userId),
        buildRollupWindowCondition(startOfPriorYear),
      ),
    )
    .catch(() => [] as LocalActivityRollupRow[]);

  const { result, enrichedInput, ytdSource, writtenDescriptionHash } =
    await enrichAndSpruceActivity({
      accessToken,
      athleteId: connection.athleteId,
      stravaActivity,
      activityInput,
      profile,
      plan,
      localRows,
    });

  const shouldWrite = process.env.STRAVA_WRITE_ENABLED === "true";

  if (parsed.data.preview) {
    return c.json({
      ok: true,
      preview: true,
      status: "preview",
      writeEnabled: shouldWrite,
      roastVariantSeed,
      originalTitle: activityInput.name,
      originalDescription: activityInput.existingDescription ?? "",
      result,
      enrichment: {
        weather: enrichedInput.weather ?? null,
        peaksCrossed: enrichedInput.terrainSplits?.peaksCrossed ?? [],
        terrainSplits: enrichedInput.terrainSplits ?? null,
        pacingBreakdown: enrichedInput.pacingBreakdown ?? null,
        gearName: enrichedInput.gearName ?? null,
        gearDistanceMeters: enrichedInput.gearDistanceMeters ?? null,
        streakDays: enrichedInput.streakDays ?? null,
        ytdDistanceMeters: enrichedInput.ytdDistanceMeters ?? null,
        ytdActivityCount: enrichedInput.ytdActivityCount ?? null,
        ytdSource,
      },
    });
  }

  let status: "applied" | "dry_run" = "dry_run";
  let stravaUpdatedAt: Date | null = existingSpruce?.stravaUpdatedAt ?? null;

  if (shouldWrite) {
    try {
      await updateStravaActivity(accessToken, stravaActivityId, {
        name: result.title,
        description: result.description,
      });
      status = "applied";
      stravaUpdatedAt = new Date();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: message, code: "STRAVA_UPDATE_FAILED", writeEnabled: true }, 502);
    }
  }

  const startedAt = parseActivityStartedAt(activityInput.startDateIso);
  const [saved] = await db
    .insert(schema.activitySpruces)
    .values({
      userId: session.userId,
      stravaActivityId,
      originalTitle: activityInput.name,
      sprucedTitle: result.title,
      originalDescription: existingSpruce?.originalDescription ?? activityInput.existingDescription ?? "",
      sprucedDescription: result.description,
      sportType: activityInput.sportType,
      distanceMeters: Math.round(activityInput.distanceMeters),
      movingTimeSeconds: Math.round(activityInput.movingTimeSeconds),
      elevationGainMeters: Math.round(activityInput.totalElevationGainMeters),
      activityStartedAt: startedAt,
      lastWrittenDescriptionHash: writtenDescriptionHash,
      maxSpeedMps: String(activityInput.maxSpeedMps),
      modulesApplied: result.modulesApplied,
      watermarkApplied: result.watermarkApplied,
      status,
      stravaUpdatedAt,
    })
    .onConflictDoUpdate({
      target: [schema.activitySpruces.userId, schema.activitySpruces.stravaActivityId],
      set: {
        originalTitle: activityInput.name,
        sprucedTitle: result.title,
        sprucedDescription: result.description,
        sportType: activityInput.sportType,
        distanceMeters: Math.round(activityInput.distanceMeters),
        movingTimeSeconds: Math.round(activityInput.movingTimeSeconds),
        elevationGainMeters: Math.round(activityInput.totalElevationGainMeters),
        activityStartedAt: startedAt,
        lastWrittenDescriptionHash: writtenDescriptionHash,
        maxSpeedMps: String(activityInput.maxSpeedMps),
        modulesApplied: result.modulesApplied,
        watermarkApplied: result.watermarkApplied,
        status,
        stravaUpdatedAt,
        errorMessage: null,
      },
    })
    .returning();

  return c.json({
    ok: true,
    status,
    writeEnabled: shouldWrite,
    roastVariantSeed,
    activity: saved,
  });
});

stravaRoutes.post("/webhook", handleWebhookEvent);
stravaRoutes.post("/webhook/:secret", handleWebhookEvent);
