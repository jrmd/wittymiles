import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeEntitlement,
  DEFAULT_FREE_PROFILE,
  DEFAULT_GOALS,
  DEFAULT_PRO_PROFILE,
  FREE_WATERMARK_TEXT,
  MANAGED_DIVIDER,
  SAMPLE_ACTIVITIES,
  SPRUCE_CATALOG,
  TRIAL_DURATION_DAYS,
  spruceActivity,
  type SpruceModuleDefinition,
  type SpruceResult,
} from "@wittymiles/shared";
import { app } from "./app";
import { dbRowToSpruceProfile } from "./routes/profile";
import {
  aggregateLocalRollups,
  buildEnrichedActivityInput,
  filterUnfetchedRecentActivities,
  hashDescription,
  hashStravaAthleteId,
  isSelfEchoUpdate,
  resolveTrialGrant,
  verifyStravaRevocation,
} from "./routes/strava";
import {
  resetInMemorySessionRevocations,
  signSessionToken,
  verifySessionToken,
} from "./services/session";

const slowCoffeeSpin = SAMPLE_ACTIVITIES.find(
  (preset) => preset.id === "slow-coffee-spin",
);

if (!slowCoffeeSpin) {
  throw new Error("Expected slow-coffee-spin preset in SAMPLE_ACTIVITIES");
}

const originalSessionSecret = process.env.SESSION_SECRET;
const originalAthleteHashSecret = process.env.ATHLETE_HASH_SECRET;
const originalStravaClientId = process.env.STRAVA_CLIENT_ID;
const originalStravaClientSecret = process.env.STRAVA_CLIENT_SECRET;
const originalStravaRedirectUri = process.env.STRAVA_REDIRECT_URI;
const originalStravaWriteEnabled = process.env.STRAVA_WRITE_ENABLED;
const originalVerifyToken = process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;
const originalWebhookSubscriptionId = process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID;
const originalWebhookSecret = process.env.STRAVA_WEBHOOK_SECRET;
const originalAppUrl = process.env.APP_URL;
const originalCorsAllowedOrigins = process.env.CORS_ALLOWED_ORIGINS;
const originalStripeSecretKey = process.env.STRIPE_SECRET_KEY;
const originalStripePriceId = process.env.STRIPE_PRICE_ID;
const originalStripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const originalStripeSuccessUrl = process.env.STRIPE_SUCCESS_URL;
const originalStripeCancelUrl = process.env.STRIPE_CANCEL_URL;

afterEach(() => {
  resetInMemorySessionRevocations();

  if (originalSessionSecret === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = originalSessionSecret;
  }

  if (originalAthleteHashSecret === undefined) {
    delete process.env.ATHLETE_HASH_SECRET;
  } else {
    process.env.ATHLETE_HASH_SECRET = originalAthleteHashSecret;
  }

  if (originalStravaClientId === undefined) {
    delete process.env.STRAVA_CLIENT_ID;
  } else {
    process.env.STRAVA_CLIENT_ID = originalStravaClientId;
  }

  if (originalStravaClientSecret === undefined) {
    delete process.env.STRAVA_CLIENT_SECRET;
  } else {
    process.env.STRAVA_CLIENT_SECRET = originalStravaClientSecret;
  }

  if (originalStravaRedirectUri === undefined) {
    delete process.env.STRAVA_REDIRECT_URI;
  } else {
    process.env.STRAVA_REDIRECT_URI = originalStravaRedirectUri;
  }

  if (originalStravaWriteEnabled === undefined) {
    delete process.env.STRAVA_WRITE_ENABLED;
  } else {
    process.env.STRAVA_WRITE_ENABLED = originalStravaWriteEnabled;
  }

  if (originalVerifyToken === undefined) {
    delete process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;
  } else {
    process.env.STRAVA_WEBHOOK_VERIFY_TOKEN = originalVerifyToken;
  }

  if (originalWebhookSubscriptionId === undefined) {
    delete process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID;
  } else {
    process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID = originalWebhookSubscriptionId;
  }

  if (originalWebhookSecret === undefined) {
    delete process.env.STRAVA_WEBHOOK_SECRET;
  } else {
    process.env.STRAVA_WEBHOOK_SECRET = originalWebhookSecret;
  }

  if (originalAppUrl === undefined) {
    delete process.env.APP_URL;
  } else {
    process.env.APP_URL = originalAppUrl;
  }

  if (originalCorsAllowedOrigins === undefined) {
    delete process.env.CORS_ALLOWED_ORIGINS;
  } else {
    process.env.CORS_ALLOWED_ORIGINS = originalCorsAllowedOrigins;
  }

  if (originalStripeSecretKey === undefined) {
    delete process.env.STRIPE_SECRET_KEY;
  } else {
    process.env.STRIPE_SECRET_KEY = originalStripeSecretKey;
  }

  if (originalStripePriceId === undefined) {
    delete process.env.STRIPE_PRICE_ID;
  } else {
    process.env.STRIPE_PRICE_ID = originalStripePriceId;
  }

  if (originalStripeWebhookSecret === undefined) {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  } else {
    process.env.STRIPE_WEBHOOK_SECRET = originalStripeWebhookSecret;
  }

  if (originalStripeSuccessUrl === undefined) {
    delete process.env.STRIPE_SUCCESS_URL;
  } else {
    process.env.STRIPE_SUCCESS_URL = originalStripeSuccessUrl;
  }

  if (originalStripeCancelUrl === undefined) {
    delete process.env.STRIPE_CANCEL_URL;
  } else {
    process.env.STRIPE_CANCEL_URL = originalStripeCancelUrl;
  }
});

describe("WittyMiles API", () => {
  it("GET / returns service metadata", async () => {
    const res = await app.request("/");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      service: string;
      status: string;
      version: string;
      endpoints: string[];
    };
    expect(body.service).toBe("wittymiles-api");
    expect(body.status).toBe("ok");
    expect(body.version).toBe("0.1.0");
    expect(Array.isArray(body.endpoints)).toBe(true);
    expect(body.endpoints.length).toBeGreaterThan(0);
  });

  it("GET /health reports health status cleanly", async () => {
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      service: string;
      db: string;
      timestamp: string;
    };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("wittymiles-api");
    expect(["connected", "unreachable", "unconfigured"]).toContain(body.db);
    expect(typeof body.timestamp).toBe("string");
  });

  it("GET /api/catalog returns 15 modules (7 Free + 8 Pro), 5 tones, and 4 samples", async () => {
    const res = await app.request("/api/catalog");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      modules: SpruceModuleDefinition[];
      tones: unknown[];
      samples: unknown[];
      freeWatermark: string;
    };
    expect(body.modules).toHaveLength(15);
    expect(body.modules.filter((m) => m.tier === "free")).toHaveLength(7);
    expect(body.modules.filter((m) => m.tier === "pro")).toHaveLength(8);
    expect(body.tones).toHaveLength(5);
    expect(body.samples).toHaveLength(4);
    expect(body.freeWatermark).toBe(FREE_WATERMARK_TEXT);
  });

  it("POST /api/preview for Free plan applies watermark and potato roast on slow-coffee-spin", async () => {
    const res = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        plan: "free",
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as SpruceResult;
    expect(body.watermarkApplied).toBe(true);
    expect(body.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(body.description).toContain(FREE_WATERMARK_TEXT);
    expect(body.description.toLowerCase()).toContain("potato");
  });

  it("POST /api/preview keeps watermark by default on Pro and removes it only when opted out", async () => {
    const defaultProRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        plan: "pro",
      }),
    });

    expect(defaultProRes.status).toBe(200);
    const defaultProBody = (await defaultProRes.json()) as SpruceResult;
    expect(defaultProBody.watermarkApplied).toBe(true);
    expect(defaultProBody.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(defaultProBody.description).toContain(FREE_WATERMARK_TEXT);

    const optOutProRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        profile: { ...DEFAULT_PRO_PROFILE, showWatermark: false },
        plan: "pro",
      }),
    });

    expect(optOutProRes.status).toBe(200);
    const optOutProBody = (await optOutProRes.json()) as SpruceResult;
    expect(optOutProBody.watermarkApplied).toBe(false);
    expect(optOutProBody.watermarkText).toBeNull();
    expect(optOutProBody.description).not.toContain(FREE_WATERMARK_TEXT);

    const forcedFreeRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        profile: { ...DEFAULT_FREE_PROFILE, showWatermark: false },
        plan: "free",
      }),
    });

    expect(forcedFreeRes.status).toBe(200);
    const forcedFreeBody = (await forcedFreeRes.json()) as SpruceResult;
    expect(forcedFreeBody.watermarkApplied).toBe(true);
    expect(forcedFreeBody.watermarkText).toBe(FREE_WATERMARK_TEXT);
    expect(forcedFreeBody.description).toContain(FREE_WATERMARK_TEXT);
  });

  it("GET /api/strava/webhook accepts valid challenge and rejects invalid token", async () => {
    process.env.STRAVA_WEBHOOK_VERIFY_TOKEN = "test-verify-secret";

    const okRes = await app.request(
      "/api/strava/webhook?hub.mode=subscribe&hub.verify_token=test-verify-secret&hub.challenge=abc123",
    );
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { "hub.challenge": string };
    expect(okBody["hub.challenge"]).toBe("abc123");

    const badRes = await app.request(
      "/api/strava/webhook?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=abc123",
    );
    expect(badRes.status).toBe(403);
  });

  it("GET /api/strava/auth/url returns 503 setup instructions when STRAVA_CLIENT_ID is unset", async () => {
    delete process.env.STRAVA_CLIENT_ID;

    const res = await app.request("/api/strava/auth/url");
    expect(res.status).toBe(503);
    const body = (await res.json()) as {
      error: string;
      setupRequired: string[];
    };
    expect(body.error).toBe("Strava credentials not configured");
    expect(body.setupRequired).toEqual([
      "STRAVA_CLIENT_ID",
      "STRAVA_CLIENT_SECRET",
      "STRAVA_REDIRECT_URI",
    ]);
  });

  it("GET /api/activities/demo returns spruced demo activities", async () => {
    const res = await app.request("/api/activities/demo");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      userId: string;
      source: string;
      activities: Array<{
        id: string;
        originalTitle: string;
        sprucedDescription: string;
        watermarkApplied: boolean;
      }>;
    };
    expect(body.userId).toBe("demo");
    expect(body.source).toBe("demo");
    expect(body.activities).toHaveLength(SAMPLE_ACTIVITIES.length);
    for (const item of body.activities) {
      expect(item.watermarkApplied).toBe(true);
      expect(item.sprucedDescription).toContain(FREE_WATERMARK_TEXT);
    }
  });

  it("PUT /api/profile/demo returns ok without persisting to DB", async () => {
    const res = await app.request("/api/profile/demo", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(DEFAULT_FREE_PROFILE),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      persisted: boolean;
    };
    expect(body.ok).toBe(true);
    expect(body.persisted).toBe(false);
  });

  it("applies strict CORS allowlist and rejects wildcard *.neon.tech origins", async () => {
    process.env.APP_URL = "https://preview.wittymiles.com";
    process.env.CORS_ALLOWED_ORIGINS = "https://staging.wittymiles.com";

    for (const allowedOrigin of [
      "https://wittymiles.com",
      "https://preview.wittymiles.com",
      "https://staging.wittymiles.com",
    ]) {
      const res = await app.request("/health", {
        headers: { Origin: allowedOrigin },
      });
      expect(res.headers.get("access-control-allow-origin")).toBe(allowedOrigin);
    }

    for (const rejectedOrigin of [
      "https://wittymiles-preview.neon.tech",
      "https://neon.tech.evil.example",
    ]) {
      const res = await app.request("/health", {
        headers: { Origin: rejectedOrigin },
      });
      expect(res.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("GET /api/billing/status/demo returns 28-day no-card Pro trial entitlement", async () => {
    const res = await app.request("/api/billing/status/demo");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      userId: string;
      plan: string;
      effectivePlan: string;
      subscriptionStatus: string;
      isTrialing: boolean;
      trialDaysRemaining: number;
      trialDurationDays: number;
      priceUsdPerYear: number;
      cardRequiredForTrial: boolean;
    };
    expect(body.userId).toBe("demo");
    expect(body.plan).toBe("pro");
    expect(body.effectivePlan).toBe("pro");
    expect(body.subscriptionStatus).toBe("trialing");
    expect(body.isTrialing).toBe(true);
    expect(body.trialDaysRemaining).toBe(28);
    expect(body.trialDurationDays).toBe(28);
    expect(body.priceUsdPerYear).toBe(8);
    expect(body.cardRequiredForTrial).toBe(false);
  });

  it("POST /api/billing/checkout returns 503 with setupRequired when Stripe env vars are unset", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_PRICE_ID;

    const res = await app.request("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "demo" }),
    });
    expect(res.status).toBe(503);
    const body = (await res.json()) as {
      error: string;
      setupRequired: string[];
      priceUsdPerYear: number;
      trialDurationDays: number;
    };
    expect(body.error).toBe("Stripe credentials not configured");
    expect(body.setupRequired).toEqual([
      "STRIPE_SECRET_KEY",
      "STRIPE_PRICE_ID",
      "STRIPE_WEBHOOK_SECRET",
    ]);
    expect(body.priceUsdPerYear).toBe(8);
    expect(body.trialDurationDays).toBe(28);
  });

  it("POST /api/billing/portal returns 503 when Stripe credentials are unset", async () => {
    delete process.env.STRIPE_SECRET_KEY;

    const res = await app.request("/api/billing/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: "cus_test123" }),
    });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { setupRequired: string[] };
    expect(body.setupRequired).toEqual([
      "STRIPE_SECRET_KEY",
      "STRIPE_PRICE_ID",
      "STRIPE_WEBHOOK_SECRET",
    ]);
  });

  it("POST /api/billing/webhook enforces STRIPE_WEBHOOK_SECRET and HMAC-SHA256 signature verification", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const unconfiguredRes = await app.request("/api/billing/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "checkout.session.completed", data: { object: {} } }),
    });
    expect(unconfiguredRes.status).toBe(503);

    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    const payload = JSON.stringify({
      id: "evt_test_123",
      type: "checkout.session.completed",
      data: { object: { customer: "cus_123", subscription: "sub_123" } },
    });

    const badSigRes = await app.request("/api/billing/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Stripe-Signature": "t=1700000000,v1=deadbeef",
      },
      body: payload,
    });
    expect(badSigRes.status).toBe(400);

    const timestamp = Math.floor(Date.now() / 1000);
    const validSig = createHmac("sha256", "whsec_test_secret")
      .update(`${timestamp}.${payload}`, "utf8")
      .digest("hex");

    const okRes = await app.request("/api/billing/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Stripe-Signature": `t=${timestamp},v1=${validSig}`,
      },
      body: payload,
    });
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as {
      ok: boolean;
      received: boolean;
      eventType: string;
    };
    expect(okBody.ok).toBe(true);
    expect(okBody.received).toBe(true);
    expect(okBody.eventType).toBe("checkout.session.completed");
  });

  it("POST /api/preview renders daily_active_goal, yearly_goal, ytd_counter with custom goals and roastVariantSeed", async () => {
    const profileWithGoals = {
      ...DEFAULT_PRO_PROFILE,
      modules: DEFAULT_PRO_PROFILE.modules.map((mod) => ({
        ...mod,
        enabled:
          mod.id === "speed_roast" ||
          mod.id === "daily_active_goal" ||
          mod.id === "yearly_goal" ||
          mod.id === "ytd_counter",
      })),
      goals: {
        dailyActiveMode: "distance" as const,
        dailyDistanceTargetMeters: 16_093.44,
        dailyMinutesTarget: 45,
        yearlyDistanceTargetMeters: 3_218_688,
      },
    };

    const res = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: {
          ...slowCoffeeSpin.activity,
          ytdDistanceMeters: 804_672,
          roastVariantSeed: 3,
        },
        profile: profileWithGoals,
        plan: "pro",
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as SpruceResult;
    expect(body.modulesApplied).toContain("daily_active_goal");
    expect(body.modulesApplied).toContain("yearly_goal");
    expect(body.modulesApplied).toContain("ytd_counter");
    expect(body.sections.some((s) => s.moduleId === "daily_active_goal")).toBe(true);
    expect(body.sections.some((s) => s.moduleId === "yearly_goal")).toBe(true);
    expect(body.sections.some((s) => s.moduleId === "ytd_counter")).toBe(true);
  });

  it("POST /api/preview supports speed_roast mode: 'roast' vs 'animal'", async () => {
    const makeProfile = (mode: "roast" | "animal") => ({
      ...DEFAULT_FREE_PROFILE,
      modules: DEFAULT_FREE_PROFILE.modules.map((mod) =>
        mod.id === "speed_roast"
          ? { ...mod, enabled: true, options: { mode } }
          : { ...mod, enabled: false },
      ),
    });

    const roastRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        profile: makeProfile("roast"),
        plan: "free",
      }),
    });
    expect(roastRes.status).toBe(200);
    const roastBody = (await roastRes.json()) as SpruceResult;
    const roastLine = roastBody.sections.find((s) => s.moduleId === "speed_roast")?.text;
    expect(roastLine).toContain(
      "8.1 mph max: you were literally slower than a potato rolling downhill.",
    );

    const animalRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        profile: makeProfile("animal"),
        plan: "free",
      }),
    });
    expect(animalRes.status).toBe(200);
    const animalBody = (await animalRes.json()) as SpruceResult;
    const animalLine = animalBody.sections.find((s) => s.moduleId === "speed_roast")?.text;
    expect(animalLine).toContain("8.1 mph max: 3.1x slower than an aardvark.");
  });

  it("GET /api/strava/status/demo reflects Strava env configuration", async () => {
    delete process.env.STRAVA_CLIENT_ID;
    delete process.env.STRAVA_CLIENT_SECRET;
    delete process.env.STRAVA_REDIRECT_URI;
    delete process.env.STRAVA_WRITE_ENABLED;

    const unconfiguredRes = await app.request("/api/strava/status/demo");
    expect(unconfiguredRes.status).toBe(200);
    const unconfiguredBody = (await unconfiguredRes.json()) as {
      configured: boolean;
      writeEnabled: boolean;
      connected: boolean;
      missingEnv: string[];
    };
    expect(unconfiguredBody.configured).toBe(false);
    expect(unconfiguredBody.writeEnabled).toBe(false);
    expect(unconfiguredBody.connected).toBe(false);
    expect(unconfiguredBody.missingEnv).toEqual([
      "STRAVA_CLIENT_ID",
      "STRAVA_CLIENT_SECRET",
      "STRAVA_REDIRECT_URI",
    ]);

    process.env.STRAVA_CLIENT_ID = "222891";
    process.env.STRAVA_CLIENT_SECRET = "test-secret";
    process.env.STRAVA_REDIRECT_URI = "https://api.wittymiles.com/api/strava/auth/callback";
    process.env.STRAVA_WRITE_ENABLED = "true";

    const configuredRes = await app.request("/api/strava/status/demo");
    expect(configuredRes.status).toBe(200);
    const configuredBody = (await configuredRes.json()) as {
      configured: boolean;
      writeEnabled: boolean;
      redirectUri: string;
      missingEnv: string[];
    };
    expect(configuredBody.configured).toBe(true);
    expect(configuredBody.writeEnabled).toBe(true);
    expect(configuredBody.redirectUri).toBe(
      "https://api.wittymiles.com/api/strava/auth/callback",
    );
    expect(configuredBody.missingEnv).toEqual([]);
  });

  it("GET /api/strava/auth/url returns OAuth URL with CSRF state cookie and ignores caller state", async () => {
    process.env.STRAVA_CLIENT_ID = "222891";
    process.env.STRAVA_CLIENT_SECRET = "test-secret";
    process.env.STRAVA_REDIRECT_URI = "https://api.wittymiles.com/api/strava/auth/callback";

    const res = await app.request("/api/strava/auth/url?state=attacker");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { url: string; scope: string };
    const parsed = new URL(body.url);
    expect(parsed.origin + parsed.pathname).toBe("https://www.strava.com/oauth/authorize");
    expect(parsed.searchParams.get("client_id")).toBe("222891");
    expect(parsed.searchParams.get("redirect_uri")).toBe(
      "https://api.wittymiles.com/api/strava/auth/callback",
    );
    const state = parsed.searchParams.get("state");
    expect(state).toBeTruthy();
    expect(state).not.toBe("attacker");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`wm_oauth_state=${state}`);
    expect(setCookie).toContain("HttpOnly");
    expect(body.scope).toBe("read,activity:read_all,activity:write");
  });

  it("POST /api/billing/webhook handles customer.subscription.created and invoice.payment_succeeded", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";

    for (const eventType of [
      "customer.subscription.created",
      "invoice.payment_succeeded",
    ]) {
      const payload = JSON.stringify({
        id: `evt_${eventType}`,
        type: eventType,
        data: { object: { id: "sub_123", customer: "cus_123", status: "active" } },
      });
      const timestamp = Math.floor(Date.now() / 1000);
      const validSig = createHmac("sha256", "whsec_test_secret")
        .update(`${timestamp}.${payload}`, "utf8")
        .digest("hex");

      const res = await app.request("/api/billing/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Stripe-Signature": `t=${timestamp},v1=${validSig}`,
        },
        body: payload,
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        ok: boolean;
        received: boolean;
        eventType: string;
      };
      expect(body.ok).toBe(true);
      expect(body.received).toBe(true);
      expect(body.eventType).toBe(eventType);
    }
  });

  it("signs, verifies, rejects tampered, expired, and missing-version session tokens", () => {
    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
    const userId = "11111111-1111-4111-8111-111111111111";
    const now = 1_750_000_000;

    const token = signSessionToken({ userId, athleteId: 42, nowSeconds: now, ttlSeconds: 3600 });
    const verified = verifySessionToken(token, now + 60);
    expect(verified).toEqual({
      userId,
      athleteId: 42,
      sessionVersion: 1,
      iat: now,
      exp: now + 3600,
    });

    const v3Token = signSessionToken({
      userId,
      athleteId: 42,
      sessionVersion: 3,
      nowSeconds: now,
      ttlSeconds: 3600,
    });
    expect(verifySessionToken(v3Token, now + 60)?.sessionVersion).toBe(3);

    // Token signed without sv claim is rejected
    const legacyPayload = Buffer.from(
      JSON.stringify({ sub: userId, aid: 42, iat: now, exp: now + 3600 }),
      "utf8",
    ).toString("base64url");
    const legacySig = createHmac("sha256", process.env.SESSION_SECRET)
      .update(legacyPayload, "utf8")
      .digest("hex");
    expect(verifySessionToken(`${legacyPayload}.${legacySig}`, now + 60)).toBeNull();

    // Tampered payload
    expect(verifySessionToken(`${token}x`, now + 60)).toBeNull();
    // Expired token
    expect(verifySessionToken(token, now + 3601)).toBeNull();
  });

  it("GET /api/auth/me returns unauthenticated without cookie", async () => {
    const res = await app.request("/api/auth/me");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { authenticated: boolean; user: unknown };
    expect(body.authenticated).toBe(false);
    expect(body.user).toBeNull();
  });

  it("GET /api/auth/login redirects to Strava and sets oauth state cookie", async () => {
    process.env.STRAVA_CLIENT_ID = "222891";
    process.env.STRAVA_CLIENT_SECRET = "test-secret";
    process.env.STRAVA_REDIRECT_URI = "https://api.wittymiles.com/api/strava/auth/callback";

    const res = await app.request("/api/auth/login");
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location.startsWith("https://www.strava.com/oauth/authorize?")).toBe(true);
    expect(location).toContain("state=");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("wm_oauth_state=");
    expect(setCookie).toContain("HttpOnly");
  });

  it("POST /api/auth/logout clears session cookie", async () => {
    const res = await app.request("/api/auth/logout", { method: "POST" });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("wm_session=");
    expect(setCookie).toContain("Max-Age=0");
  });

  it("locks down /me and UUID routes with 401/403", async () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
    const userA = "11111111-1111-4111-8111-111111111111";
    const userB = "22222222-2222-4222-8222-222222222222";
    const tokenA = signSessionToken({ userId: userA, athleteId: 101 });

    try {
      // Unauthenticated /me endpoints -> 401
      for (const req of [
        () => app.request("/api/profile/me"),
        () =>
          app.request("/api/profile/me", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(DEFAULT_FREE_PROFILE),
          }),
        () => app.request("/api/activities/me"),
        () => app.request("/api/strava/status/me"),
        () => app.request("/api/billing/status/me"),
      ]) {
        const res = await req();
        expect(res.status).toBe(401);
      }

      // Unauthenticated UUID endpoints -> 401
      for (const req of [
        () => app.request(`/api/profile/${userB}`),
        () =>
          app.request(`/api/profile/${userB}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(DEFAULT_FREE_PROFILE),
          }),
        () => app.request(`/api/activities/${userB}`),
        () => app.request(`/api/strava/status/${userB}`),
        () => app.request(`/api/billing/status/${userB}`),
      ]) {
        const res = await req();
        expect(res.status).toBe(401);
      }

      // Authenticated as userA requesting userB -> 403
      const cookieHeader = { Cookie: `wm_session=${encodeURIComponent(tokenA)}` };
      for (const req of [
        () => app.request(`/api/profile/${userB}`, { headers: cookieHeader }),
        () =>
          app.request(`/api/profile/${userB}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...cookieHeader },
            body: JSON.stringify(DEFAULT_FREE_PROFILE),
          }),
        () => app.request(`/api/activities/${userB}`, { headers: cookieHeader }),
        () => app.request(`/api/strava/status/${userB}`, { headers: cookieHeader }),
        () => app.request(`/api/billing/status/${userB}`, { headers: cookieHeader }),
      ]) {
        const res = await req();
        expect(res.status).toBe(403);
      }
    } finally {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    }
  });

  it("POST /api/billing/checkout and /portal require auth when Stripe is configured", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    process.env.STRIPE_PRICE_ID = "price_test_dummy";

    const checkoutRes = await app.request("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "11111111-1111-4111-8111-111111111111" }),
    });
    expect(checkoutRes.status).toBe(401);

    const portalRes = await app.request("/api/billing/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: "cus_test123" }),
    });
    expect(portalRes.status).toBe(401);
  });

  it("POST /api/billing/checkout enables Stripe promotion codes", async () => {
    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    process.env.STRIPE_PRICE_ID = "price_test_dummy";

    const originalFetch = globalThis.fetch;
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    let capturedBody = "";

    globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      capturedBody = String(init?.body ?? "");
      return new Response(
        JSON.stringify({ id: "cs_test_promo", url: "https://checkout.stripe.com/c/pay/cs_test_promo" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    try {
      const token = signSessionToken({
        userId: "11111111-1111-4111-8111-111111111111",
        athleteId: 42,
      });
      const res = await app.request("/api/billing/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `wm_session=${encodeURIComponent(token)}`,
        },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(200);
      expect(capturedBody).toContain("allow_promotion_codes=true");
    } finally {
      globalThis.fetch = originalFetch;
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    }
  });

  it("POST /api/strava/webhook handles deauthorization, activity delete, and activity update", async () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID = "401523";

    try {
      const deauthRes = await app.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "athlete",
          object_id: 43394885,
          aspect_type: "update",
          owner_id: 43394885,
          subscription_id: 401523,
          updates: { authorized: "false" },
        }),
      });
      expect(deauthRes.status).toBe(200);
      const deauthBody = (await deauthRes.json()) as { status: string; athleteId: number };
      expect(deauthBody.status).toBe("deauthorized");
      expect(deauthBody.athleteId).toBe(43394885);

      const deleteRes = await app.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 123456789,
          aspect_type: "delete",
          owner_id: 43394885,
          subscription_id: 401523,
          updates: {},
        }),
      });
      expect(deleteRes.status).toBe(200);
      const deleteBody = (await deleteRes.json()) as { status: string; stravaActivityId: number };
      expect(deleteBody.status).toBe("deleted");
      expect(deleteBody.stravaActivityId).toBe(123456789);

      const updateRes = await app.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 123456789,
          aspect_type: "update",
          owner_id: 43394885,
          subscription_id: 401523,
          updates: { title: "Evening Tempo" },
        }),
      });
      expect(updateRes.status).toBe(200);
      const updateBody = (await updateRes.json()) as { ok: boolean; status: string };
      expect(updateBody.ok).toBe(true);
    } finally {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    }
  });

  it("sets baseline security headers including HSTS on API and web responses", async () => {
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("strict-transport-security")).toBe(
      "max-age=31536000; includeSubDomains",
    );

    const webHeadersPath = resolve(process.cwd(), "../web/public/_headers");
    const webHeaders = readFileSync(webHeadersPath, "utf8");
    expect(webHeaders).toContain(
      "Strict-Transport-Security: max-age=31536000; includeSubDomains",
    );
  });

  it("POST /api/preview rejects oversized or duplicate module arrays and bodies over 32 KB", async () => {
    const tooManyModules = Array.from({ length: 16 }, () => ({
      id: "speed_roast" as const,
      enabled: true,
    }));
    const tooManyRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        profile: { ...DEFAULT_FREE_PROFILE, modules: tooManyModules },
        plan: "free",
      }),
    });
    expect(tooManyRes.status).toBe(400);
    expect(((await tooManyRes.json()) as { code: string }).code).toBe(
      "VALIDATION_ERROR",
    );

    const duplicateModules = [
      { id: "speed_roast" as const, enabled: true },
      { id: "speed_roast" as const, enabled: true },
    ];
    const dupRes = await app.request("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity: slowCoffeeSpin.activity,
        profile: { ...DEFAULT_FREE_PROFILE, modules: duplicateModules },
        plan: "free",
      }),
    });
    expect(dupRes.status).toBe(400);
    expect(((await dupRes.json()) as { code: string }).code).toBe(
      "VALIDATION_ERROR",
    );

    const oversizedBody = JSON.stringify({
      activity: {
        ...slowCoffeeSpin.activity,
        existingDescription: "a".repeat(40 * 1024),
      },
      plan: "free",
    });
    const oversizedRes = await app.request("/api/preview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(oversizedBody, "utf8")),
      },
      body: oversizedBody,
    });
    expect(oversizedRes.status).toBe(413);
    expect(((await oversizedRes.json()) as { code: string }).code).toBe(
      "PAYLOAD_TOO_LARGE",
    );
  });

  it("hashes Strava athlete IDs and prevents trial renewal across reconnects", () => {
    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
    delete process.env.ATHLETE_HASH_SECRET;

    const hashA1 = hashStravaAthleteId(43394885);
    const hashA2 = hashStravaAthleteId(43394885);
    const hashB = hashStravaAthleteId(99887766);

    expect(hashA1).toBe(hashA2);
    expect(hashA1).not.toBe(hashB);
    expect(hashA1).not.toContain("43394885");
    expect(hashA1).toMatch(/^[0-9a-f]{64}$/);

    process.env.ATHLETE_HASH_SECRET = "dedicated-athlete-hash-secret-value";
    const hashADedicated = hashStravaAthleteId(43394885);
    expect(hashADedicated).not.toBe(hashA1);

    const now = new Date("2026-12-21T12:00:00Z");
    const firstGrant = resolveTrialGrant(null, now);
    expect(firstGrant.plan).toBe("pro");
    expect(firstGrant.subscriptionStatus).toBe("trialing");
    expect(firstGrant.shouldRecordRedemption).toBe(true);
    expect(firstGrant.trialEndsAt.getTime() - now.getTime()).toBe(
      TRIAL_DURATION_DAYS * 86_400_000,
    );

    const midTrialReconnect = resolveTrialGrant(
      {
        trialStartsAt: new Date("2026-12-10T12:00:00Z"),
        trialEndsAt: new Date("2027-01-07T12:00:00Z"),
      },
      now,
    );
    expect(midTrialReconnect.plan).toBe("pro");
    expect(midTrialReconnect.subscriptionStatus).toBe("trialing");
    expect(midTrialReconnect.shouldRecordRedemption).toBe(false);
    expect(midTrialReconnect.trialEndsAt.toISOString()).toBe(
      "2027-01-07T12:00:00.000Z",
    );

    const expiredReconnect = resolveTrialGrant(
      {
        trialStartsAt: new Date("2026-10-01T12:00:00Z"),
        trialEndsAt: new Date("2026-10-29T12:00:00Z"),
      },
      now,
    );
    expect(expiredReconnect.plan).toBe("free");
    expect(expiredReconnect.subscriptionStatus).toBe("free");
    expect(expiredReconnect.shouldRecordRedemption).toBe(false);
    expect(
      computeEntitlement({
        plan: expiredReconnect.plan,
        subscriptionStatus: expiredReconnect.subscriptionStatus,
        trialEndsAt: expiredReconnect.trialEndsAt,
        now,
      }).effectivePlan,
    ).toBe("free");
  });

  it("POST /api/auth/logout revokes session tokens server-side without affecting newer versions", async () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";

    const userId = "11111111-1111-4111-8111-111111111111";
    const otherUserId = "22222222-2222-4222-8222-222222222222";
    const v1Token = signSessionToken({ userId, athleteId: 101, sessionVersion: 1 });
    const v1Headers = { Cookie: `wm_session=${encodeURIComponent(v1Token)}` };

    try {
      // Token passes auth before logout (403 on other user proves auth passed)
      const preLogoutRes = await app.request(`/api/profile/${otherUserId}`, {
        headers: v1Headers,
      });
      expect(preLogoutRes.status).toBe(403);

      const logoutRes = await app.request("/api/auth/logout", {
        method: "POST",
        headers: v1Headers,
      });
      expect(logoutRes.status).toBe(200);

      // Replaying revoked v1 token is rejected with 401 on protected endpoints
      for (const path of [
        "/api/profile/me",
        "/api/billing/status/me",
        "/api/strava/status/me",
      ]) {
        const res = await app.request(path, { headers: v1Headers });
        expect(res.status).toBe(401);
      }

      // A newer session version (v2) remains accepted
      const v2Token = signSessionToken({ userId, athleteId: 101, sessionVersion: 2 });
      const v2Headers = { Cookie: `wm_session=${encodeURIComponent(v2Token)}` };
      const v2Res = await app.request(`/api/profile/${otherUserId}`, {
        headers: v2Headers,
      });
      expect(v2Res.status).toBe(403);

      // Replaying already-revoked v1 token to logout must NOT revoke v2
      const staleLogoutRes = await app.request("/api/auth/logout", {
        method: "POST",
        headers: v1Headers,
      });
      expect(staleLogoutRes.status).toBe(200);

      const v2StillValidRes = await app.request(`/api/profile/${otherUserId}`, {
        headers: v2Headers,
      });
      expect(v2StillValidRes.status).toBe(403);
    } finally {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    }
  });

  it("requires SESSION_SECRET for signing and verifying session tokens", () => {
    delete process.env.SESSION_SECRET;
    process.env.STRAVA_CLIENT_SECRET = "should-not-be-used-as-session-secret";

    expect(() =>
      signSessionToken({
        userId: "11111111-1111-4111-8111-111111111111",
        athleteId: 42,
      }),
    ).toThrow(/SESSION_SECRET/);

    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
    const token = signSessionToken({
      userId: "11111111-1111-4111-8111-111111111111",
      athleteId: 42,
    });
    delete process.env.SESSION_SECRET;
    expect(verifySessionToken(token)).toBeNull();
  });

  it("rejects OAuth callbacks missing or mismatching wm_oauth_state cookie", async () => {
    const missingCookieRes = await app.request(
      "/api/strava/auth/callback?code=abc&state=x&format=json",
    );
    expect(missingCookieRes.status).toBe(400);
    const missingCookieBody = (await missingCookieRes.json()) as {
      code: string;
    };
    expect(missingCookieBody.code).toBe("INVALID_OAUTH_STATE");

    const mismatchRes = await app.request(
      "/api/strava/auth/callback?code=abc&state=wrong&format=json",
      {
        headers: { Cookie: "wm_oauth_state=expected" },
      },
    );
    expect(mismatchRes.status).toBe(400);
    const mismatchBody = (await mismatchRes.json()) as { code: string };
    expect(mismatchBody.code).toBe("INVALID_OAUTH_STATE");
    const setCookie = mismatchRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("wm_oauth_state=");
    expect(setCookie).toContain("Max-Age=0");
  });

  it("GET /api/strava/webhook returns 503 when STRAVA_WEBHOOK_VERIFY_TOKEN is unset", async () => {
    delete process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;
    const res = await app.request(
      "/api/strava/webhook?hub.mode=subscribe&hub.verify_token=wittymiles-dev-verify&hub.challenge=abc123",
    );
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("WEBHOOK_UNCONFIGURED");
  });

  it("POST /api/strava/webhook enforces subscription ID and optional secret path/query", async () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    delete process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID;
    delete process.env.STRAVA_WEBHOOK_SECRET;

    const validPayload = JSON.stringify({
      object_type: "activity",
      object_id: 123456789,
      aspect_type: "delete",
      owner_id: 43394885,
      subscription_id: 401523,
      updates: {},
    });

    try {
      const unconfiguredRes = await app.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      });
      expect(unconfiguredRes.status).toBe(503);

      process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID = "401523";
      const wrongSubRes = await app.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 123456789,
          aspect_type: "delete",
          owner_id: 43394885,
          subscription_id: 999999,
          updates: {},
        }),
      });
      expect(wrongSubRes.status).toBe(403);

      process.env.STRAVA_WEBHOOK_SECRET = "super-secret-hook-token";
      const missingSecretRes = await app.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: validPayload,
      });
      expect(missingSecretRes.status).toBe(403);

      const wrongSecretRes = await app.request(
        "/api/strava/webhook/wrong-token",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: validPayload,
        },
      );
      expect(wrongSecretRes.status).toBe(403);

      const pathSecretRes = await app.request(
        "/api/strava/webhook/super-secret-hook-token",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: validPayload,
        },
      );
      expect(pathSecretRes.status).toBe(200);

      const querySecretRes = await app.request(
        "/api/strava/webhook?token=super-secret-hook-token",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: validPayload,
        },
      );
      expect(querySecretRes.status).toBe(200);
    } finally {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    }
  });

  it("verifyStravaRevocation distinguishes active, revoked, refreshed, and error states", async () => {
    const originalFetch = globalThis.fetch;
    process.env.STRAVA_CLIENT_ID = "222891";
    process.env.STRAVA_CLIENT_SECRET = "test-secret";

    try {
      // 1. 200 athlete -> still_authorized
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ id: 42 }), { status: 200 })) as typeof fetch;
      expect(
        await verifyStravaRevocation({
          accessToken: "acc",
          refreshToken: "ref",
        }),
      ).toBe("still_authorized");

      // 2. 401 athlete + 400 refresh -> revoked
      let callCount = 0;
      globalThis.fetch = (async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response("unauthorized", { status: 401 });
        }
        return new Response("invalid_grant", { status: 400 });
      }) as typeof fetch;
      expect(
        await verifyStravaRevocation({
          accessToken: "acc",
          refreshToken: "ref",
        }),
      ).toBe("revoked");

      // 3. 401 athlete + 200 refresh + 200 athlete -> still_authorized
      let refreshedCalled = false;
      callCount = 0;
      globalThis.fetch = (async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response("unauthorized", { status: 401 });
        }
        if (callCount === 2) {
          return new Response(
            JSON.stringify({
              token_type: "Bearer",
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              expires_in: 3600,
              access_token: "new_acc",
              refresh_token: "new_ref",
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ id: 42 }), { status: 200 });
      }) as typeof fetch;
      expect(
        await verifyStravaRevocation({
          accessToken: "acc",
          refreshToken: "ref",
          onTokensRefreshed: async () => {
            refreshedCalled = true;
          },
        }),
      ).toBe("still_authorized");
      expect(refreshedCalled).toBe(true);

      // 4. 500 athlete -> error
      globalThis.fetch = (async () =>
        new Response("server error", { status: 500 })) as typeof fetch;
      expect(
        await verifyStravaRevocation({
          accessToken: "acc",
          refreshToken: "ref",
        }),
      ).toBe("error");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("validates redirect URLs on Stripe checkout and portal endpoints", async () => {
    process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    process.env.STRIPE_PRICE_ID = "price_test_dummy";

    const originalFetch = globalThis.fetch;
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          id: "cs_test_redirect",
          url: "https://checkout.stripe.com/c/pay/cs_test_redirect",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as typeof fetch;

    try {
      const token = signSessionToken({
        userId: "11111111-1111-4111-8111-111111111111",
        athleteId: 42,
      });
      const authHeaders = {
        "Content-Type": "application/json",
        Cookie: `wm_session=${encodeURIComponent(token)}`,
      };

      const badSuccessRes = await app.request("/api/billing/checkout", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ successUrl: "https://evil.example/phish" }),
      });
      expect(badSuccessRes.status).toBe(400);
      expect(((await badSuccessRes.json()) as { code: string }).code).toBe(
        "INVALID_REDIRECT_URL",
      );

      const badCancelRes = await app.request("/api/billing/checkout", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ cancelUrl: "https://evil.example/cancel" }),
      });
      expect(badCancelRes.status).toBe(400);
      expect(((await badCancelRes.json()) as { code: string }).code).toBe(
        "INVALID_REDIRECT_URL",
      );

      const okCheckoutRes = await app.request("/api/billing/checkout", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          successUrl: "https://wittymiles.com/dashboard?billing=success",
          cancelUrl: "https://wittymiles.com/dashboard?billing=canceled",
        }),
      });
      expect(okCheckoutRes.status).toBe(200);

      const badPortalRes = await app.request("/api/billing/portal", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ returnUrl: "https://evil.example/exit" }),
      });
      expect(badPortalRes.status).toBe(400);
      expect(((await badPortalRes.json()) as { code: string }).code).toBe(
        "INVALID_REDIRECT_URL",
      );
    } finally {
      globalThis.fetch = originalFetch;
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    }
  });

  it("dbRowToSpruceProfile preserves custom module order, options, protectCustomTitles, and falls back to legacy modules", () => {
    const now = new Date("2026-12-22T10:00:00Z");
    const customRow = {
      id: "profile-1",
      userId: "user-1",
      enabled: true,
      tone: "dry_wit",
      unitSystem: "metric",
      titleMode: "prefix",
      descriptionMode: "append",
      protectCustomTitles: false,
      modules: ["speed_roast", "weather_excuse"],
      moduleConfigs: [
        { id: "weather_excuse", enabled: true },
        { id: "speed_roast", enabled: true, options: { mode: "animal" } },
        { id: "daily_miles", enabled: false },
        // Unknown or duplicate entries should be ignored cleanly
        { id: "unknown_future_module", enabled: true },
        { id: "speed_roast", enabled: false },
      ],
      customFooter: "Keep moving",
      showWatermark: false,
      sportFilters: ["Run", "TrailRun"],
      goals: {
        ...DEFAULT_GOALS,
        monthlyDistanceTargetMeters: 100_000,
        streakRestDaysPerWeek: 2,
      },
      createdAt: now,
      updatedAt: now,
    };

    const parsedCustom = dbRowToSpruceProfile(customRow);
    expect(parsedCustom.protectCustomTitles).toBe(false);
    expect(parsedCustom.modules.slice(0, 3)).toEqual([
      { id: "weather_excuse", enabled: true },
      { id: "speed_roast", enabled: true, options: { mode: "animal" } },
      { id: "daily_miles", enabled: false },
    ]);
    // Newly added catalog modules not present in moduleConfigs are appended disabled
    expect(parsedCustom.modules).toHaveLength(SPRUCE_CATALOG.length);
    const appended = parsedCustom.modules.slice(3);
    expect(appended.every((m) => !m.enabled)).toBe(true);
    expect(parsedCustom.goals?.monthlyDistanceTargetMeters).toBe(100_000);
    expect(parsedCustom.goals?.streakRestDaysPerWeek).toBe(2);

    // Legacy fallback when moduleConfigs is null
    const legacyRow = {
      ...customRow,
      protectCustomTitles: true,
      moduleConfigs: null,
      modules: ["daily_miles", "speed_roast"],
    };
    const parsedLegacy = dbRowToSpruceProfile(legacyRow);
    expect(parsedLegacy.protectCustomTitles).toBe(true);
    expect(parsedLegacy.modules.map((m) => m.id)).toEqual(
      SPRUCE_CATALOG.map((d) => d.id),
    );
    expect(
      parsedLegacy.modules.filter((m) => m.enabled).map((m) => m.id).sort(),
    ).toEqual(["daily_miles", "speed_roast"]);
  });

  it("hashDescription and isSelfEchoUpdate deterministically ignore self-echoes without clobbering user edits", () => {
    const desc = `User note${MANAGED_DIVIDER}Managed stats`;
    const descHash = hashDescription(desc);
    expect(descHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDescription(desc)).toBe(descHash);
    expect(hashDescription(`${desc} edited`)).not.toBe(descHash);

    // Exact self-echo -> ignored
    expect(
      isSelfEchoUpdate({
        existingSprucedTitle: "Morning Ride",
        existingSportType: "Ride",
        existingLastWrittenDescriptionHash: descHash,
        updatedTitle: "Morning Ride",
        updatedType: "Ride",
        updatedDescription: desc,
      }),
    ).toBe(true);

    // User manually removed WittyMiles block (same title/sport) -> NOT self-echo
    expect(
      isSelfEchoUpdate({
        existingSprucedTitle: "Morning Ride",
        existingSportType: "Ride",
        existingLastWrittenDescriptionHash: descHash,
        updatedTitle: "Morning Ride",
        updatedType: "Ride",
        updatedDescription: "User note",
      }),
    ).toBe(false);

    // User cleared description completely -> NOT self-echo
    expect(
      isSelfEchoUpdate({
        existingSprucedTitle: "Morning Ride",
        existingSportType: "Ride",
        existingLastWrittenDescriptionHash: descHash,
        updatedTitle: "Morning Ride",
        updatedType: "Ride",
        updatedDescription: "",
      }),
    ).toBe(false);

    // User changed title while description unchanged -> NOT self-echo
    expect(
      isSelfEchoUpdate({
        existingSprucedTitle: "Morning Ride",
        existingSportType: "Ride",
        existingLastWrittenDescriptionHash: descHash,
        updatedTitle: "Coffee Loop",
        updatedType: "Ride",
        updatedDescription: desc,
      }),
    ).toBe(false);

    // Legacy row without description hash falls back to title + sportType
    expect(
      isSelfEchoUpdate({
        existingSprucedTitle: "Morning Ride",
        existingSportType: "Ride",
        existingLastWrittenDescriptionHash: null,
        updatedTitle: "Morning Ride",
        updatedType: "Ride",
        updatedDescription: "anything",
      }),
    ).toBe(true);
  });

  it("aggregateLocalRollups computes daily, MTD, YTD, prior-year, and streak rollups from local rows", () => {
    const rollups = aggregateLocalRollups({
      currentActivityId: 999,
      currentActivity: {
        distanceMeters: 10_000,
        movingTimeSeconds: 3000,
        totalElevationGainMeters: 150,
        startDateIso: "2026-12-22T08:00:00Z",
      },
      restDaysPerWeek: 1,
      rows: [
        // Duplicate of current activity should be ignored
        {
          stravaActivityId: 999,
          distanceMeters: 10_000,
          movingTimeSeconds: 3000,
          elevationGainMeters: 150,
          activityStartedAt: new Date("2026-12-22T08:00:00Z"),
          createdAt: new Date("2026-12-22T08:00:00Z"),
        },
        // Earlier today
        {
          stravaActivityId: 100,
          distanceMeters: 5_000,
          movingTimeSeconds: 1800,
          elevationGainMeters: 50,
          activityStartedAt: new Date("2026-12-22T06:00:00Z"),
          createdAt: new Date("2026-12-22T06:00:00Z"),
        },
        // Yesterday (2026-12-21)
        {
          stravaActivityId: 101,
          distanceMeters: 8_000,
          movingTimeSeconds: 2400,
          elevationGainMeters: 100,
          activityStartedAt: new Date("2026-12-21T07:00:00Z"),
          createdAt: new Date("2026-12-21T07:00:00Z"),
        },
        // Skip 2026-12-20 (1 rest day allowed)
        // 2026-12-19
        {
          stravaActivityId: 102,
          distanceMeters: 6_000,
          movingTimeSeconds: 1800,
          elevationGainMeters: 80,
          activityStartedAt: new Date("2026-12-19T07:00:00Z"),
          createdAt: new Date("2026-12-19T07:00:00Z"),
        },
        // Earlier this year (November)
        {
          stravaActivityId: 103,
          distanceMeters: 20_000,
          movingTimeSeconds: 5400,
          elevationGainMeters: 300,
          activityStartedAt: new Date("2026-11-10T07:00:00Z"),
          createdAt: new Date("2026-11-10T07:00:00Z"),
        },
        // Prior year same day
        {
          stravaActivityId: 50,
          distanceMeters: 7_500,
          movingTimeSeconds: 2400,
          elevationGainMeters: 90,
          activityStartedAt: new Date("2025-12-22T07:00:00Z"),
          createdAt: new Date("2025-12-22T07:00:00Z"),
        },
        // Prior year earlier
        {
          stravaActivityId: 51,
          distanceMeters: 12_500,
          movingTimeSeconds: 3600,
          elevationGainMeters: 200,
          activityStartedAt: new Date("2025-05-01T07:00:00Z"),
          createdAt: new Date("2025-05-01T07:00:00Z"),
        },
        // Prior year after Dec 22 (excluded from same-date YTD comparison)
        {
          stravaActivityId: 52,
          distanceMeters: 9_000,
          movingTimeSeconds: 3000,
          elevationGainMeters: 100,
          activityStartedAt: new Date("2025-12-29T07:00:00Z"),
          createdAt: new Date("2025-12-29T07:00:00Z"),
        },
      ],
    });

    expect(rollups.dailyDistanceBeforeMeters).toBe(5_000);
    expect(rollups.dailyActiveMinutesBefore).toBe(30);
    expect(rollups.mtdDistanceMeters).toBe(29_000);
    expect(rollups.mtdMinutes).toBe(150);
    expect(rollups.mtdElevationGainMeters).toBe(380);
    expect(rollups.ytdDistanceMeters).toBe(49_000);
    expect(rollups.ytdMinutes).toBe(240);
    expect(rollups.ytdElevationGainMeters).toBe(680);
    expect(rollups.ytdActivityCount).toBe(5);
    expect(rollups.lastYearSameDayDistanceMeters).toBe(7_500);
    expect(rollups.lastYearYtdDistanceMeters).toBe(20_000);
    expect(rollups.streakDays).toBe(4);
    expect(rollups.streakRestDaysUsed).toBe(1);

    // Without prior-year rows, lastYear* fields stay undefined
    const noPrior = aggregateLocalRollups({
      currentActivityId: 1,
      currentActivity: {
        distanceMeters: 5_000,
        movingTimeSeconds: 1500,
        totalElevationGainMeters: 40,
        startDateIso: "2026-12-22T08:00:00Z",
      },
      rows: [],
    });
    expect(noPrior.lastYearSameDayDistanceMeters).toBeUndefined();
    expect(noPrior.lastYearYtdDistanceMeters).toBeUndefined();
    expect(noPrior.streakDays).toBe(1);
    expect(noPrior.ytdActivityCount).toBe(1);
  });

  it("buildEnrichedActivityInput feeds enrichment into spruceActivity and degrades cleanly when providers return undefined", () => {
    const baseActivity = {
      name: "Morning Run",
      sportType: "Run",
      distanceMeters: 10_000,
      movingTimeSeconds: 3000,
      elapsedTimeSeconds: 3120,
      totalElevationGainMeters: 220,
      maxSpeedMps: 4.5,
      averageSpeedMps: 3.33,
      startDateIso: "2026-12-22T07:00:00Z",
      existingDescription: `Felt strong today.${MANAGED_DIVIDER}Old automated block`,
    };

    const enriched = buildEnrichedActivityInput({
      activity: baseActivity,
      weather: {
        tempC: 11,
        feelsLikeC: 7,
        windKph: 18,
        windGustKph: 30,
        headwindPercent: 62,
        aqi: 68,
        uvIndex: 6,
        condition: "partly cloudy",
        isDaylight: true,
        goldenHourMinutes: 15,
      },
      streams: {
        time: [0, 60, 120, 180, 240, 300],
        distance: [0, 200, 400, 405, 605, 805],
        altitude: [100, 112, 124, 124, 110, 100],
        velocity_smooth: [3.2, 3.3, 1.5, 0.1, 3.4, 3.2],
        moving: [true, true, true, false, true, true],
      },
      peaksCrossed: ["Hawk Hill", "Hawk Hill", "Slacker Ridge"],
      gear: { name: "Pegasus 41", distanceMeters: 420_000 },
      athleteStats: {
        ytd_run_totals: {
          count: 88,
          distance: 920_000,
          moving_time: 270_000,
          elevation_gain: 14_500,
        },
      },
      rollups: {
        dailyDistanceBeforeMeters: 0,
        dailyActiveMinutesBefore: 0,
        mtdDistanceMeters: 120_000,
        mtdMinutes: 600,
        mtdElevationGainMeters: 1800,
        ytdDistanceMeters: 500_000,
        ytdMinutes: 2500,
        ytdElevationGainMeters: 7000,
        ytdActivityCount: 40,
        lastYearSameDayDistanceMeters: 6000,
        lastYearYtdDistanceMeters: 800_000,
        streakDays: 5,
        streakRestDaysUsed: 0,
      },
    });

    // Strava athlete stats win over local DB rollups for YTD
    expect(enriched.ytdDistanceMeters).toBe(920_000);
    expect(enriched.ytdActivityCount).toBe(88);
    expect(enriched.ytdMinutes).toBe(4500);
    expect(enriched.ytdElevationGainMeters).toBe(14_500);
    // Local rollups provide MTD, prior-year, and streak
    expect(enriched.mtdDistanceMeters).toBe(120_000);
    expect(enriched.lastYearSameDayDistanceMeters).toBe(6000);
    expect(enriched.lastYearYtdDistanceMeters).toBe(800_000);
    expect(enriched.streakDays).toBe(5);
    // Gear, deduped peaks, terrain splits, pacing breakdown, and prose preservation
    expect(enriched.gearName).toBe("Pegasus 41");
    expect(enriched.gearDistanceMeters).toBe(420_000);
    expect(enriched.terrainSplits?.peaksCrossed).toEqual(["Hawk Hill", "Slacker Ridge"]);
    expect(enriched.pacingBreakdown).toBeDefined();
    expect(enriched.existingDescription).toBe("Felt strong today.");

    const proAllOn = {
      ...DEFAULT_PRO_PROFILE,
      modules: DEFAULT_PRO_PROFILE.modules.map((mod) => ({ ...mod, enabled: true })),
    };
    const spruced = spruceActivity({
      activity: enriched,
      profile: proAllOn,
      plan: "pro",
    });
    expect(spruced.description).toContain("Felt strong today.");
    expect(spruced.description).not.toContain("Old automated block");
    expect(spruced.description).toContain("Hawk Hill");
    expect(spruced.description).toContain("Pegasus 41");
    expect(spruced.description).toContain("AQI 68");

    // Graceful degradation when all enrichment providers return undefined
    const minimal = buildEnrichedActivityInput({
      activity: { ...baseActivity, existingDescription: undefined },
    });
    const minimalSpruced = spruceActivity({
      activity: minimal,
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    expect(minimalSpruced.description.length).toBeGreaterThan(0);
  });

  it("filterUnfetchedRecentActivities removes already-ingested IDs and sorts oldest-first", () => {
    const filtered = filterUnfetchedRecentActivities(
      [
        {
          id: 30,
          name: "Newest",
          distance: 5000,
          moving_time: 1500,
          elapsed_time: 1500,
          total_elevation_gain: 50,
          start_date: "2026-12-22T09:00:00Z",
        },
        {
          id: 20,
          name: "Already Ingested",
          distance: 5000,
          moving_time: 1500,
          elapsed_time: 1500,
          total_elevation_gain: 50,
          start_date: "2026-12-21T09:00:00Z",
        },
        {
          id: 10,
          name: "Oldest Missing",
          distance: 5000,
          moving_time: 1500,
          elapsed_time: 1500,
          total_elevation_gain: 50,
          start_date: "2026-12-20T09:00:00Z",
        },
      ],
      new Set([20]),
    );

    expect(filtered.map((item) => item.id)).toEqual([10, 30]);
  });

  it("POST /api/strava/activities/sync and /:id/rerun enforce auth and validate activity IDs", async () => {
    process.env.SESSION_SECRET = "test-session-secret-for-rerun-sync-123456";

    const unauthSync = await app.request("/api/strava/activities/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 10 }),
    });
    expect(unauthSync.status).toBe(401);

    const unauthRerun = await app.request("/api/strava/activities/12345/rerun", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reroll: true }),
    });
    expect(unauthRerun.status).toBe(401);

    const token = signSessionToken({
      userId: "11111111-1111-4111-8111-111111111111",
      athleteId: 42,
      sessionVersion: 1,
    });
    const invalidIdRerun = await app.request("/api/strava/activities/not-a-number/rerun", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `wm_session=${token}`,
      },
      body: JSON.stringify({}),
    });
    expect(invalidIdRerun.status).toBe(400);
  });

  it("aggregateLocalRollups excludes future-day rows from MTD/YTD and later same-day rows from daily-before totals", () => {
    const rollups = aggregateLocalRollups({
      currentActivityId: 200,
      currentActivity: {
        distanceMeters: 10_000,
        movingTimeSeconds: 3000,
        totalElevationGainMeters: 100,
        startDateIso: "2026-11-15T08:00:00Z",
      },
      rows: [
        // Earlier same day -> included in daily-before, MTD, YTD
        {
          stravaActivityId: 201,
          distanceMeters: 4_000,
          movingTimeSeconds: 1200,
          elevationGainMeters: 40,
          activityStartedAt: new Date("2026-11-15T06:00:00Z"),
          createdAt: new Date("2026-11-15T06:00:00Z"),
        },
        // Later same day -> excluded from daily-before
        {
          stravaActivityId: 202,
          distanceMeters: 7_000,
          movingTimeSeconds: 2100,
          elevationGainMeters: 70,
          activityStartedAt: new Date("2026-11-15T14:00:00Z"),
          createdAt: new Date("2026-11-15T14:00:00Z"),
        },
        // Future day in same month -> excluded from MTD and YTD
        {
          stravaActivityId: 203,
          distanceMeters: 15_000,
          movingTimeSeconds: 4500,
          elevationGainMeters: 150,
          activityStartedAt: new Date("2026-11-20T08:00:00Z"),
          createdAt: new Date("2026-11-20T08:00:00Z"),
        },
        // Future month in same year -> excluded from YTD
        {
          stravaActivityId: 204,
          distanceMeters: 25_000,
          movingTimeSeconds: 7500,
          elevationGainMeters: 250,
          activityStartedAt: new Date("2026-12-05T08:00:00Z"),
          createdAt: new Date("2026-12-05T08:00:00Z"),
        },
        // Earlier day same month -> included in MTD and YTD
        {
          stravaActivityId: 205,
          distanceMeters: 5_000,
          movingTimeSeconds: 1500,
          elevationGainMeters: 50,
          activityStartedAt: new Date("2026-11-10T08:00:00Z"),
          createdAt: new Date("2026-11-10T08:00:00Z"),
        },
      ],
    });

    expect(rollups.dailyDistanceBeforeMeters).toBe(4_000);
    expect(rollups.dailyActiveMinutesBefore).toBe(20);
    // Current (10k) + earlier same day (4k) + later same day (7k, same dateKey <= today) + Nov 10 (5k) = 26k
    expect(rollups.mtdDistanceMeters).toBe(26_000);
    expect(rollups.ytdDistanceMeters).toBe(26_000);
    expect(rollups.ytdActivityCount).toBe(4);
  });

  it("handles Strava token refresh failures, sync 429 abort, rerun description restore, UTC weather timestamp, and webhook guards", async () => {
    process.env.SESSION_SECRET = "test-session-secret-for-mocked-routes-123";
    process.env.STRAVA_CLIENT_ID = "222891";
    process.env.STRAVA_CLIENT_SECRET = "test-secret";
    process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID = "401523";
    process.env.STRAVA_WRITE_ENABLED = "true";

    const userId = "11111111-1111-4111-8111-111111111111";
    const athleteId = 42;
    const token = signSessionToken({ userId, athleteId, sessionVersion: 1 });
    const authHeaders = {
      "Content-Type": "application/json",
      Cookie: `wm_session=${encodeURIComponent(token)}`,
    };

    const expiredConnection = {
      id: "conn-1",
      userId,
      athleteId,
      accessToken: "expired-access",
      refreshToken: "stale-refresh",
      expiresAt: new Date(Date.now() - 3600_000),
      scope: "read,activity:read_all,activity:write",
      athleteSummary: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const activeConnection = {
      ...expiredConnection,
      accessToken: "valid-access",
      expiresAt: new Date(Date.now() + 3600_000),
    };

    const makeChain = (resolveValue: unknown) => {
      const chain: Record<string, unknown> = {};
      const self = () => chain;
      chain.from = self;
      chain.where = self;
      chain.limit = () => Promise.resolve(resolveValue);
      chain.values = self;
      chain.set = self;
      chain.onConflictDoNothing = self;
      chain.onConflictDoUpdate = self;
      chain.returning = () => Promise.resolve(resolveValue);
      chain.then = (
        onFulfilled?: (value: unknown) => unknown,
        onRejected?: (reason: unknown) => unknown,
      ) => Promise.resolve(resolveValue).then(onFulfilled, onRejected);
      chain.catch = (onRejected?: (reason: unknown) => unknown) =>
        Promise.resolve(resolveValue).catch(onRejected);
      return chain;
    };

    const originalFetch = globalThis.fetch;

    try {
      let selectQueue: unknown[] = [];
      let insertReturningQueue: unknown[] = [];
      const updateSets: Array<Record<string, unknown>> = [];
      const deleteCalled = { count: 0 };
      const weatherDates: string[] = [];
      const stravaPutCalls: Array<{ url: string; body: unknown }> = [];
      const stravaGetActivityCalls: number[] = [];

      const mockDb = {
        select: () => makeChain(selectQueue.shift() ?? []),
        insert: () => ({
          values: () => ({
            onConflictDoNothing: () => ({
              returning: () => Promise.resolve(insertReturningQueue.shift() ?? []),
            }),
            onConflictDoUpdate: () => ({
              returning: () => Promise.resolve(insertReturningQueue.shift() ?? []),
            }),
            returning: () => Promise.resolve(insertReturningQueue.shift() ?? []),
            then: (resolve: (v: unknown) => unknown) =>
              Promise.resolve(undefined).then(resolve),
          }),
        }),
        update: () => ({
          set: (payload: Record<string, unknown>) => {
            updateSets.push(payload);
            return makeChain([]);
          },
        }),
        delete: () => {
          deleteCalled.count += 1;
          return makeChain([]);
        },
      };

      const schema = await import("./db/schema");
      vi.resetModules();
      vi.doMock("./db/index", () => ({
        db: mockDb,
        isDatabaseConfigured: () => true,
        schema,
      }));
      vi.doMock("./services/weather", () => ({
        fetchActivityWeather: async (params: { startDateIso: string }) => {
          weatherDates.push(params.startDateIso);
          return undefined;
        },
      }));
      vi.doMock("./services/peaks", () => ({
        fetchPeaksCrossed: async () => [],
      }));
      vi.doMock("./services/strava-enrichment", async () => {
        const actual = await vi.importActual<typeof import("./services/strava-enrichment")>(
          "./services/strava-enrichment",
        );
        return {
          ...actual,
          fetchStravaActivityStreams: async () => undefined,
          fetchStravaAthleteStats: async () => undefined,
          fetchStravaGear: async () => undefined,
        };
      });

      const { app: mockedApp } = await import("./app");

      // 1. /activities/sync returns 401 STRAVA_REAUTH_REQUIRED on Strava 400 refresh failure
      selectQueue = [
        [{ sessionVersion: 1 }], // session check
        [expiredConnection], // stravaConnections
      ];
      globalThis.fetch = (async () =>
        new Response("invalid_grant", { status: 400 })) as typeof fetch;

      const syncReauthRes = await mockedApp.request("/api/strava/activities/sync", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ limit: 5 }),
      });
      expect(syncReauthRes.status).toBe(401);
      expect(await syncReauthRes.json()).toMatchObject({
        ok: false,
        error: "STRAVA_REAUTH_REQUIRED",
      });

      // 2. /activities/:id/rerun returns 502 STRAVA_TOKEN_REFRESH_FAILED on Strava 500
      selectQueue = [
        [{ sessionVersion: 1 }],
        [expiredConnection],
      ];
      globalThis.fetch = (async () =>
        new Response("server error", { status: 500 })) as typeof fetch;

      const rerunRefreshFailRes = await mockedApp.request(
        "/api/strava/activities/123/rerun",
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({ preview: true }),
        },
      );
      expect(rerunRefreshFailRes.status).toBe(502);
      expect(await rerunRefreshFailRes.json()).toMatchObject({
        ok: false,
        error: "STRAVA_TOKEN_REFRESH_FAILED",
      });

      // 3. /activities/sync imports recent activities without sprucing or writing to Strava
      selectQueue = [
        [{ sessionVersion: 1 }],
        [activeConnection],
        [{ id: userId, plan: "pro", subscriptionStatus: "active", trialEndsAt: null }],
        [], // spruceProfiles
        [], // existingRows
      ];
      insertReturningQueue = [
        [{ id: "imp-1", stravaActivityId: 1001, status: "imported", originalTitle: "Morning Ride", sprucedTitle: "Morning Ride", modulesApplied: [], watermarkApplied: false, stravaUpdatedAt: null }],
        [{ id: "imp-2", stravaActivityId: 1002, status: "imported", originalTitle: "Lunch Run", sprucedTitle: "Lunch Run", modulesApplied: [], watermarkApplied: false, stravaUpdatedAt: null }],
      ];
      const syncPutCalls: string[] = [];
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === "PUT") {
          syncPutCalls.push(url);
          return new Response("should not write", { status: 500 });
        }
        if (url.includes("/athlete/activities")) {
          return new Response(
            JSON.stringify([
              { id: 1001, name: "Morning Ride", sport_type: "Ride", distance: 12000, moving_time: 1800, elapsed_time: 1900, total_elevation_gain: 120, max_speed: 12, start_date: "2026-12-20T08:00:00Z" },
              { id: 1002, name: "Lunch Run", sport_type: "Run", distance: 5000, moving_time: 1500, elapsed_time: 1520, total_elevation_gain: 40, max_speed: 4.5, start_date: "2026-12-21T08:00:00Z" },
            ]),
            { status: 200 },
          );
        }
        const match = /\/activities\/(\d+)/.exec(url);
        if (match) {
          stravaGetActivityCalls.push(Number(match[1]));
          return new Response("should not fetch detail", { status: 500 });
        }
        return new Response("not found", { status: 404 });
      }) as typeof fetch;

      const syncImportRes = await mockedApp.request("/api/strava/activities/sync", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ limit: 5 }),
      });
      expect(syncImportRes.status).toBe(200);
      const syncImportBody = (await syncImportRes.json()) as {
        ok: boolean;
        ingestedCount: number;
        failedCount: number;
        activities: Array<{ status: string; stravaUpdatedAt: null }>;
      };
      expect(syncImportBody.ok).toBe(true);
      expect(syncImportBody.ingestedCount).toBe(2);
      expect(syncImportBody.failedCount).toBe(0);
      expect(syncImportBody.activities.every((a) => a.status === "imported")).toBe(true);
      expect(stravaGetActivityCalls).toEqual([]);
      expect(syncPutCalls).toEqual([]);

      // 4. /activities/:id/rerun restores originalDescription & passes true UTC start_date to weather
      const oldSprucedDesc = `User note${MANAGED_DIVIDER}Previous generated stats`;
      selectQueue = [
        [{ sessionVersion: 1 }],
        [activeConnection],
        [
          {
            id: "spruce-1",
            userId,
            stravaActivityId: 555,
            originalTitle: "Morning Ride",
            sprucedTitle: "Morning Ride — Spruced",
            originalDescription: "User note",
            sprucedDescription: oldSprucedDesc,
            lastWrittenDescriptionHash: hashDescription(oldSprucedDesc),
            sportType: "Ride",
            stravaUpdatedAt: null,
          },
        ],
        [{ id: userId, plan: "pro", subscriptionStatus: "active", trialEndsAt: null }],
        [], // spruceProfiles -> DEFAULT_FREE_PROFILE
        [], // localRows
      ];
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            id: 555,
            athlete: { id: athleteId },
            name: "Morning Ride — Spruced",
            sport_type: "Ride",
            distance: 10_000,
            moving_time: 2400,
            elapsed_time: 2500,
            total_elevation_gain: 100,
            max_speed: 6.0,
            average_speed: 4.1,
            start_date: "2026-12-22T15:00:00Z",
            start_date_local: "2026-12-22T07:00:00Z",
            description: oldSprucedDesc,
          }),
          { status: 200 },
        )) as typeof fetch;

      const rerunRes = await mockedApp.request("/api/strava/activities/555/rerun", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ preview: true }),
      });
      expect(rerunRes.status).toBe(200);
      const rerunBody = (await rerunRes.json()) as {
        originalTitle: string;
        originalDescription: string;
      };
      expect(rerunBody.originalTitle).toBe("Morning Ride");
      expect(rerunBody.originalDescription).toBe("User note");
      expect(weatherDates).toEqual(["2026-12-22T15:00:00Z"]);

      // 5. Webhook activity.create returns ignored/already_processed when atomic claim conflicts
      selectQueue = [
        [activeConnection],
      ];
      insertReturningQueue = [
        [{ id: "evt-1" }], // webhookEvents insert
        [], // atomic claim conflict
      ];
      const dupWebhookRes = await mockedApp.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 777,
          aspect_type: "create",
          owner_id: athleteId,
          subscription_id: 401523,
          updates: {},
        }),
      });
      expect(dupWebhookRes.status).toBe(200);
      expect(await dupWebhookRes.json()).toMatchObject({
        ok: true,
        ignored: true,
        reason: "already_processed",
        stravaActivityId: 777,
      });

      // 6. Webhook activity.create skips Strava PUT and persists status: "skipped" when nothing changed
      updateSets.length = 0;
      stravaPutCalls.length = 0;
      selectQueue = [
        [activeConnection],
        [{ id: userId, plan: "pro", subscriptionStatus: "active", trialEndsAt: null }],
        [
          {
            id: "prof-1",
            userId,
            enabled: true,
            tone: "dry_wit",
            unitSystem: "metric",
            titleMode: "keep",
            protectCustomTitles: true,
            modules: [],
            moduleConfigs: [],
            customFooter: null,
            showWatermark: false,
            sportFilters: ["Ride"],
            goals: DEFAULT_GOALS,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        [], // localRows
      ];
      insertReturningQueue = [
        [{ id: "evt-2" }], // webhookEvents insert
        [{ id: "claim-2" }], // activitySpruces atomic claim
      ];
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (init?.method === "PUT") {
          stravaPutCalls.push({ url, body: init.body });
          return new Response("{}", { status: 200 });
        }
        return new Response(
          JSON.stringify({
            id: 778,
            athlete: { id: athleteId },
            name: "Quiet Spin",
            sport_type: "Ride",
            distance: 10_000,
            moving_time: 2400,
            elapsed_time: 2400,
            total_elevation_gain: 50,
            max_speed: 6.0,
            average_speed: 4.1,
            start_date: "2026-12-22T15:00:00Z",
            description: "Just riding",
          }),
          { status: 200 },
        );
      }) as typeof fetch;

      const noopWebhookRes = await mockedApp.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 778,
          aspect_type: "create",
          owner_id: athleteId,
          subscription_id: 401523,
          updates: {},
        }),
      });
      expect(noopWebhookRes.status).toBe(200);
      expect(await noopWebhookRes.json()).toMatchObject({
        ok: true,
        status: "skipped",
        stravaActivityId: 778,
      });
      expect(stravaPutCalls).toHaveLength(0);
      expect(updateSets.some((set) => set.status === "skipped" && set.sprucedTitle === "Quiet Spin")).toBe(true);

      // 7. Webhook activity.update persists sprucedDescription and lastWrittenDescriptionHash
      updateSets.length = 0;
      const newEditedDesc = "Athlete manually edited description";
      selectQueue = [
        [activeConnection],
        [
          {
            id: "spruce-9",
            sprucedTitle: "Morning Ride",
            sportType: "Ride",
            lastWrittenDescriptionHash: hashDescription("Old generated description"),
          },
        ],
      ];
      insertReturningQueue = [[{ id: "evt-3" }]];
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            id: 779,
            athlete: { id: athleteId },
            name: "Morning Ride",
            sport_type: "Ride",
            distance: 5000,
            moving_time: 1200,
            elapsed_time: 1200,
            total_elevation_gain: 20,
            description: newEditedDesc,
          }),
          { status: 200 },
        )) as typeof fetch;

      const updateWebhookRes = await mockedApp.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 779,
          aspect_type: "update",
          owner_id: athleteId,
          subscription_id: 401523,
          updates: { title: "Morning Ride" },
        }),
      });
      expect(updateWebhookRes.status).toBe(200);
      expect(
        updateSets.some(
          (set) =>
            set.sprucedDescription === newEditedDesc &&
            set.lastWrittenDescriptionHash === hashDescription(newEditedDesc),
        ),
      ).toBe(true);

      // 8. Webhook activity.create deletes its "processing" claim on fetch error so retries can recover
      deleteCalled.count = 0;
      selectQueue = [[activeConnection]];
      insertReturningQueue = [
        [{ id: "evt-4" }],
        [{ id: "claim-4" }],
      ];
      globalThis.fetch = (async () =>
        new Response("Strava outage", { status: 503 })) as typeof fetch;

      const failedFetchWebhookRes = await mockedApp.request("/api/strava/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object_type: "activity",
          object_id: 780,
          aspect_type: "create",
          owner_id: athleteId,
          subscription_id: 401523,
          updates: {},
        }),
      });
      expect(failedFetchWebhookRes.status).toBe(200);
      expect(await failedFetchWebhookRes.json()).toMatchObject({
        ok: false,
        status: "failed",
      });
      expect(deleteCalled.count).toBe(1);
    } finally {
      globalThis.fetch = originalFetch;
      vi.doUnmock("./db/index");
      vi.doUnmock("./services/weather");
      vi.doUnmock("./services/peaks");
      vi.doUnmock("./services/strava-enrichment");
      vi.resetModules();
    }
  });
});
