export const STRAVA_OAUTH_SCOPE = "read,activity:read_all,activity:write";

export const STRAVA_MISSING_ENV_VARS = [
  "STRAVA_CLIENT_ID",
  "STRAVA_CLIENT_SECRET",
  "STRAVA_REDIRECT_URI",
] as const;

const STRAVA_AUTH_BASE_URL = "https://www.strava.com/oauth/authorize";
const STRAVA_TOKEN_URL = "https://www.strava.com/oauth/token";
const STRAVA_API_BASE_URL = "https://www.strava.com/api/v3";
const STRAVA_REQUEST_TIMEOUT_MS = 10_000;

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

export interface StravaConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface StravaAthlete {
  id: number;
  username?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  profile?: string | null;
  profile_medium?: string | null;
}

export interface StravaTokenResponse {
  token_type: string;
  expires_at: number;
  expires_in: number;
  refresh_token: string;
  access_token: string;
  athlete?: StravaAthlete;
}

export interface StravaDetailedActivity {
  id: number;
  athlete?: { id: number };
  name: string;
  description?: string | null;
  type?: string;
  sport_type?: string;
  distance: number;
  moving_time: number;
  elapsed_time: number;
  total_elevation_gain: number;
  average_speed?: number;
  max_speed?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_watts?: number;
  max_watts?: number;
  weighted_average_watts?: number;
  average_cadence?: number;
  calories?: number;
  kilojoules?: number;
  suffer_score?: number;
  pr_count?: number;
  achievement_count?: number;
  kudos_count?: number;
  start_date?: string;
  start_date_local?: string;
  start_latlng?: [number, number] | null;
  end_latlng?: [number, number] | null;
  timezone?: string;
  trainer?: boolean;
  commute?: boolean;
  manual?: boolean;
  device_name?: string | null;
  gear_id?: string | null;
  external_id?: string | null;
}

export interface StravaUpdateActivityInput {
  name?: string;
  description?: string;
}

export class StravaApiError extends Error {
  readonly status: number;
  readonly responseBody: string;

  constructor(message: string, status: number, responseBody: string) {
    super(message);
    this.name = "StravaApiError";
    this.status = status;
    this.responseBody = responseBody;
  }
}

export function getStravaConfig(): StravaConfig | null {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  const redirectUri = process.env.STRAVA_REDIRECT_URI?.trim();

  if (!clientId || !clientSecret || !redirectUri) {
    return null;
  }

  return { clientId, clientSecret, redirectUri };
}

export function buildStravaAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state?: string;
  scope?: string;
}): string {
  const url = new URL(STRAVA_AUTH_BASE_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("approval_prompt", "auto");
  url.searchParams.set("scope", params.scope ?? STRAVA_OAUTH_SCOPE);
  if (params.state) {
    url.searchParams.set("state", params.state);
  }
  return url.toString();
}

export async function exchangeStravaCode(params: {
  clientId: string;
  clientSecret: string;
  code: string;
}): Promise<StravaTokenResponse> {
  const res = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
      grant_type: "authorization_code",
    }),
    signal: createTimeoutSignal(STRAVA_REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new StravaApiError(
      `Strava token exchange failed with status ${res.status}`,
      res.status,
      body,
    );
  }

  return (await res.json()) as StravaTokenResponse;
}

export async function refreshStravaToken(params: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<StravaTokenResponse> {
  const res = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      refresh_token: params.refreshToken,
      grant_type: "refresh_token",
    }),
    signal: createTimeoutSignal(STRAVA_REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new StravaApiError(
      `Strava token refresh failed with status ${res.status}`,
      res.status,
      body,
    );
  }

  return (await res.json()) as StravaTokenResponse;
}

export async function fetchStravaAthlete(
  accessToken: string,
): Promise<StravaAthlete> {
  const res = await fetch(`${STRAVA_API_BASE_URL}/athlete`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    signal: createTimeoutSignal(STRAVA_REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new StravaApiError(
      `Failed to fetch Strava athlete (status ${res.status})`,
      res.status,
      body,
    );
  }

  return (await res.json()) as StravaAthlete;
}

export async function fetchStravaActivity(
  accessToken: string,
  activityId: number,
): Promise<StravaDetailedActivity> {
  const res = await fetch(
    `${STRAVA_API_BASE_URL}/activities/${encodeURIComponent(String(activityId))}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: createTimeoutSignal(STRAVA_REQUEST_TIMEOUT_MS),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new StravaApiError(
      `Failed to fetch Strava activity ${activityId} (status ${res.status})`,
      res.status,
      body,
    );
  }

  return (await res.json()) as StravaDetailedActivity;
}

export async function fetchStravaRecentActivities(
  accessToken: string,
  perPage = 10,
): Promise<StravaDetailedActivity[]> {
  const clamped = Math.max(1, Math.min(30, Math.floor(perPage)));
  const res = await fetch(
    `${STRAVA_API_BASE_URL}/athlete/activities?per_page=${clamped}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: createTimeoutSignal(STRAVA_REQUEST_TIMEOUT_MS),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new StravaApiError(
      `Failed to fetch recent Strava activities (status ${res.status})`,
      res.status,
      body,
    );
  }

  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as StravaDetailedActivity[]) : [];
}

export async function updateStravaActivity(
  accessToken: string,
  activityId: number,
  updates: StravaUpdateActivityInput,
): Promise<StravaDetailedActivity> {
  const res = await fetch(
    `${STRAVA_API_BASE_URL}/activities/${encodeURIComponent(String(activityId))}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(updates),
      signal: createTimeoutSignal(STRAVA_REQUEST_TIMEOUT_MS),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new StravaApiError(
      `Failed to update Strava activity ${activityId} (status ${res.status})`,
      res.status,
      body,
    );
  }

  return (await res.json()) as StravaDetailedActivity;
}
