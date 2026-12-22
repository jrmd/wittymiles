import {
  DEFAULT_FREE_PROFILE,
  FREE_WATERMARK_TEXT,
  SAMPLE_ACTIVITIES,
  SPRUCE_CATALOG,
  TONE_PRESETS,
  spruceActivity,
  type ActivityInput,
  type PlanTier,
  type SampleActivityPreset,
  type SpruceModuleDefinition,
  type SpruceModuleId,
  type SpruceProfile,
  type SpruceResult,
  type TonePreset,
} from "@wittymiles/shared";

const DEFAULT_API_URL = "https://api.wittymiles.com";

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  return (configured && configured.trim().length > 0 ? configured : DEFAULT_API_URL).replace(
    /\/+$/,
    "",
  );
}

export interface CatalogResponse {
  modules: SpruceModuleDefinition[];
  tones: TonePreset[];
  samples: SampleActivityPreset[];
  freeWatermark: string;
  source: "live-api" | "local-fallback";
}

export interface PreviewSpruceRequest {
  activity: ActivityInput;
  profile: SpruceProfile;
  plan: PlanTier;
}

export interface PreviewSpruceResponse {
  result: SpruceResult;
  latencyMs: number;
  source: "live-api" | "local-fallback";
}

export interface ProfileResponse {
  userId: string;
  plan: PlanTier;
  profile: SpruceProfile;
  persisted: boolean;
  source: "live-api" | "local-fallback";
}

export interface SaveProfileResponse {
  ok: boolean;
  persisted: boolean;
  profile: SpruceProfile;
  source: "live-api" | "local-fallback";
}

export interface ActivityRecord {
  id: string;
  stravaActivityId: number;
  sportType: string;
  distanceMeters: number;
  maxSpeedMps: string;
  originalTitle: string;
  sprucedTitle: string;
  originalDescription: string;
  sprucedDescription: string;
  modulesApplied: SpruceModuleId[];
  watermarkApplied: boolean;
  status: string;
  activityStartedAt?: string | null;
  createdAt: string;
}

export interface ActivitiesResponse {
  userId: string;
  source: "database" | "demo" | "local-fallback";
  activities: ActivityRecord[];
}

export interface RerunEnrichmentSnapshot {
  weather: ActivityInput["weather"] | null;
  peaksCrossed: string[];
  terrainSplits: ActivityInput["terrainSplits"] | null;
  pacingBreakdown: ActivityInput["pacingBreakdown"] | null;
  gearName: string | null;
  gearDistanceMeters: number | null;
  streakDays: number | null;
  ytdDistanceMeters: number | null;
  ytdActivityCount: number | null;
  ytdSource: "strava" | "local" | "activity";
}

export interface RerunActivityResponse {
  ok: boolean;
  preview?: boolean;
  status: string;
  writeEnabled: boolean;
  roastVariantSeed?: number;
  originalTitle?: string;
  originalDescription?: string;
  result?: SpruceResult;
  enrichment?: RerunEnrichmentSnapshot;
  activity?: ActivityRecord;
  error?: string;
}

export interface SyncRecentActivitiesResponse {
  ok: boolean;
  fetchedCount: number;
  alreadyIngestedCount: number;
  ingestedCount: number;
  skippedCount: number;
  failedCount: number;
  writeEnabled: boolean;
  profileEnabled: boolean;
  activities: ActivityRecord[];
  error?: string;
}

export interface StravaAuthUrlResponse {
  ok: boolean;
  url?: string;
  scope?: string;
  error?: string;
  setupRequired?: string[];
}

export interface StravaStatusResponse {
  ok: boolean;
  userId: string;
  configured: boolean;
  writeEnabled: boolean;
  redirectUri: string;
  missingEnv: string[];
  connected: boolean;
  athlete: {
    id: number;
    name: string;
    username: string | null;
    profile: string | null;
  } | null;
  scope: string | null;
  source: "live-api" | "local-fallback";
}

export interface BillingStatusResponse {
  ok: boolean;
  userId: string;
  plan: PlanTier;
  effectivePlan: PlanTier;
  subscriptionStatus: "free" | "trialing" | "active" | "past_due" | "canceled";
  isTrialing: boolean;
  trialDaysRemaining: number;
  trialDurationDays: number;
  priceUsdPerYear: number;
  cardRequiredForTrial: boolean;
  stripeConfigured: boolean;
  hasStripeCustomer?: boolean;
  currentPeriodEnd?: string | null;
  trialEndsAt?: string | null;
  source: "live-api" | "local-fallback";
}

export interface BillingPortalResponse {
  ok: boolean;
  url?: string;
  error?: string;
}

export interface CheckoutResponse {
  ok: boolean;
  url?: string;
  sessionId?: string;
  priceUsdPerYear?: number;
  trialDurationDays?: number;
  error?: string;
  setupRequired?: string[];
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function buildFallbackActivities(userId: string): ActivitiesResponse {
  const now = Date.now();
  const activities: ActivityRecord[] = SAMPLE_ACTIVITIES.map((preset, index) => {
    const spruced = spruceActivity({
      activity: preset.activity,
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    return {
      id: `demo-${preset.id}`,
      stravaActivityId: 9000000000 + index,
      sportType: preset.activity.sportType,
      distanceMeters: Math.round(preset.activity.distanceMeters),
      maxSpeedMps: String(preset.activity.maxSpeedMps),
      originalTitle: preset.activity.name,
      sprucedTitle: spruced.title,
      originalDescription: preset.activity.existingDescription ?? "",
      sprucedDescription: spruced.description,
      modulesApplied: spruced.modulesApplied,
      watermarkApplied: spruced.watermarkApplied,
      status: "demo",
      createdAt: new Date(now - index * 1000 * 60 * 60 * 18).toISOString(),
    };
  });

  return {
    userId,
    source: "local-fallback",
    activities,
  };
}

export interface AuthUser {
  id: string;
  displayName: string;
  email: string | null;
  stravaAthleteId: number | null;
  athlete: {
    id: number;
    name: string;
    username: string | null;
    profile: string | null;
  } | null;
  stravaConnected: boolean;
  plan: PlanTier;
  effectivePlan: PlanTier;
  subscriptionStatus: "free" | "trialing" | "active" | "past_due" | "canceled";
  isTrialing: boolean;
  trialDaysRemaining: number;
  trialDurationDays: number;
  priceUsdPerYear: number;
  hasStripeCustomer: boolean;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
}

export interface AuthMeResponse {
  authenticated: boolean;
  user: AuthUser | null;
}

export function getStravaLoginUrl(): string {
  return `${getApiBaseUrl()}/api/auth/login`;
}

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { authenticated: false, user: null };
    }
    const data = (await response.json()) as Partial<AuthMeResponse>;
    if (!data.authenticated || !data.user) {
      return { authenticated: false, user: null };
    }
    return {
      authenticated: true,
      user: data.user,
    };
  } catch {
    return { authenticated: false, user: null };
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
  } catch {
    // Best-effort cookie clear
  }
}

export async function fetchCatalog(): Promise<CatalogResponse> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/catalog`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`Catalog HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      modules: SpruceModuleDefinition[];
      tones: TonePreset[];
      samples: SampleActivityPreset[];
      freeWatermark: string;
    };
    return {
      modules: data.modules,
      tones: data.tones,
      samples: data.samples,
      freeWatermark: data.freeWatermark,
      source: "live-api",
    };
  } catch {
    return {
      modules: SPRUCE_CATALOG,
      tones: TONE_PRESETS,
      samples: SAMPLE_ACTIVITIES,
      freeWatermark: FREE_WATERMARK_TEXT,
      source: "local-fallback",
    };
  }
}

export async function previewSpruce(
  input: PreviewSpruceRequest,
): Promise<PreviewSpruceResponse> {
  const startedAt = nowMs();
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/preview`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      throw new Error(`Preview HTTP ${response.status}`);
    }

    const result = (await response.json()) as SpruceResult;
    const latencyMs = Math.max(1, Math.round(nowMs() - startedAt));
    return { result, latencyMs, source: "live-api" };
  } catch {
    const result = spruceActivity(input);
    const latencyMs = Math.max(1, Math.round(nowMs() - startedAt));
    return { result, latencyMs, source: "local-fallback" };
  }
}

export async function fetchProfile(userId = "me"): Promise<ProfileResponse> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/profile/${encodeURIComponent(userId)}`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!response.ok) {
    throw new Error(`Profile HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    userId: string;
    plan: PlanTier;
    profile: SpruceProfile;
    persisted: boolean;
  };
  return { ...data, source: "live-api" };
}

export async function saveProfile(
  userId: string,
  profile: SpruceProfile,
): Promise<SaveProfileResponse> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/profile/${encodeURIComponent(userId)}`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(profile),
    },
  );
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!response.ok) {
    throw new Error(`Save profile HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    ok: boolean;
    persisted: boolean;
    profile: SpruceProfile;
  };
  return { ...data, source: "live-api" };
}

export async function fetchActivities(userId = "me"): Promise<ActivitiesResponse> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/activities/${encodeURIComponent(userId)}`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!response.ok) {
    throw new Error(`Activities HTTP ${response.status}`);
  }
  return (await response.json()) as ActivitiesResponse;
}

export async function rerunActivitySpruce(
  stravaActivityId: number,
  options?: { reroll?: boolean; seed?: number; preview?: boolean },
): Promise<RerunActivityResponse> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/strava/activities/${encodeURIComponent(String(stravaActivityId))}/rerun`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        reroll: options?.reroll ?? true,
        ...(options?.seed !== undefined ? { seed: options.seed } : {}),
        ...(options?.preview !== undefined ? { preview: options.preview } : {}),
      }),
    },
  );
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  const data = (await response.json().catch(() => ({}))) as Partial<RerunActivityResponse>;
  if (!response.ok) {
    return {
      ok: false,
      status: "failed",
      writeEnabled: Boolean(data.writeEnabled),
      error: data.error ?? `Rerun HTTP ${response.status}`,
    };
  }
  return {
    ok: Boolean(data.ok),
    preview: data.preview,
    status: data.status ?? "dry_run",
    writeEnabled: Boolean(data.writeEnabled),
    roastVariantSeed: data.roastVariantSeed,
    originalTitle: data.originalTitle,
    originalDescription: data.originalDescription,
    result: data.result,
    enrichment: data.enrichment,
    activity: data.activity,
    ...(data.error ? { error: data.error } : {}),
  };
}

export async function syncRecentActivities(
  limit = 10,
): Promise<SyncRecentActivitiesResponse> {
  const response = await fetch(`${getApiBaseUrl()}/api/strava/activities/sync`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ limit }),
  });
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  const data = (await response
    .json()
    .catch(() => ({}))) as Partial<SyncRecentActivitiesResponse>;
  if (!response.ok) {
    return {
      ok: false,
      fetchedCount: 0,
      alreadyIngestedCount: 0,
      ingestedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      writeEnabled: Boolean(data.writeEnabled),
      profileEnabled: data.profileEnabled ?? true,
      activities: [],
      error: data.error ?? `Sync HTTP ${response.status}`,
    };
  }
  return {
    ok: Boolean(data.ok),
    fetchedCount: data.fetchedCount ?? 0,
    alreadyIngestedCount: data.alreadyIngestedCount ?? 0,
    ingestedCount: data.ingestedCount ?? 0,
    skippedCount: data.skippedCount ?? 0,
    failedCount: data.failedCount ?? 0,
    writeEnabled: Boolean(data.writeEnabled),
    profileEnabled: data.profileEnabled ?? true,
    activities: Array.isArray(data.activities) ? data.activities : [],
    ...(data.error ? { error: data.error } : {}),
  };
}

export async function fetchStravaAuthUrl(): Promise<StravaAuthUrlResponse> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/strava/auth/url`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const data = (await response.json()) as {
      url?: string;
      scope?: string;
      error?: string;
      setupRequired?: string[];
    };
    if (!response.ok) {
      return {
        ok: false,
        error: data.error ?? `Strava auth HTTP ${response.status}`,
        setupRequired: data.setupRequired,
      };
    }
    return {
      ok: true,
      url: data.url,
      scope: data.scope,
    };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the WittyMiles API right now.",
    };
  }
}

export async function fetchStravaStatus(
  userId = "me",
): Promise<StravaStatusResponse> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/strava/status/${encodeURIComponent(userId)}`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!response.ok) {
    throw new Error(`Strava status HTTP ${response.status}`);
  }
  const data = (await response.json()) as Partial<StravaStatusResponse>;
  return {
    ok: true,
    userId: data.userId ?? userId,
    configured: Boolean(data.configured),
    writeEnabled: Boolean(data.writeEnabled),
    redirectUri:
      data.redirectUri ?? "https://api.wittymiles.com/api/strava/auth/callback",
    missingEnv: Array.isArray(data.missingEnv) ? data.missingEnv : [],
    connected: Boolean(data.connected),
    athlete: data.athlete ?? null,
    scope: data.scope ?? null,
    source: "live-api",
  };
}

export async function fetchBillingStatus(
  userId = "me",
): Promise<BillingStatusResponse> {
  const response = await fetch(
    `${getApiBaseUrl()}/api/billing/status/${encodeURIComponent(userId)}`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );
  if (response.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!response.ok) {
    throw new Error(`Billing status HTTP ${response.status}`);
  }
  const data = (await response.json()) as Partial<BillingStatusResponse>;
  return {
    ok: true,
    userId: data.userId ?? userId,
    plan: data.plan ?? "free",
    effectivePlan: data.effectivePlan ?? data.plan ?? "free",
    subscriptionStatus: data.subscriptionStatus ?? "free",
    isTrialing: data.isTrialing ?? false,
    trialDaysRemaining: data.trialDaysRemaining ?? 28,
    trialDurationDays: data.trialDurationDays ?? 28,
    priceUsdPerYear: data.priceUsdPerYear ?? 8,
    cardRequiredForTrial: data.cardRequiredForTrial ?? false,
    stripeConfigured: data.stripeConfigured ?? false,
    hasStripeCustomer: Boolean(data.hasStripeCustomer),
    currentPeriodEnd: data.currentPeriodEnd ?? null,
    trialEndsAt: data.trialEndsAt ?? null,
    source: "live-api",
  };
}

export async function createCheckoutSession(input?: {
  email?: string;
}): Promise<CheckoutResponse> {
  try {
    const body: Record<string, string> = {};
    if (input?.email) {
      body.customerEmail = input.email;
    }
    const response = await fetch(`${getApiBaseUrl()}/api/billing/checkout`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as {
      url?: string;
      sessionId?: string;
      priceUsdPerYear?: number;
      trialDurationDays?: number;
      error?: string;
      setupRequired?: string[];
    };
    if (!response.ok) {
      return {
        ok: false,
        priceUsdPerYear: data.priceUsdPerYear ?? 8,
        trialDurationDays: data.trialDurationDays ?? 28,
        error:
          data.error ??
          (response.status === 401
            ? "Please sign in with Strava to upgrade."
            : response.status === 503
              ? "Stripe billing is temporarily unavailable."
              : `Checkout HTTP ${response.status}`),
        setupRequired: data.setupRequired,
      };
    }
    return {
      ok: true,
      url: data.url,
      sessionId: data.sessionId,
      priceUsdPerYear: data.priceUsdPerYear ?? 8,
      trialDurationDays: data.trialDurationDays ?? 28,
    };
  } catch {
    return {
      ok: false,
      priceUsdPerYear: 8,
      trialDurationDays: 28,
      error: "Unable to reach the WittyMiles billing endpoint right now.",
    };
  }
}

export async function createBillingPortalSession(input?: {
  returnUrl?: string;
}): Promise<BillingPortalResponse> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/billing/portal`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(input ?? {}),
    });
    const data = (await response.json()) as {
      url?: string;
      error?: string;
    };
    if (!response.ok || !data.url) {
      return {
        ok: false,
        error:
          data.error ??
          (response.status === 401
            ? "Please sign in with Strava to manage billing."
            : `Billing portal HTTP ${response.status}`),
      };
    }
    return {
      ok: true,
      url: data.url,
    };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the WittyMiles billing portal right now.",
    };
  }
}
