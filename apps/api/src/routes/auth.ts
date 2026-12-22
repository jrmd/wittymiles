import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { computeEntitlement, type PlanTier } from "@wittymiles/shared";
import { db, isDatabaseConfigured, schema } from "../db/index";
import { normalizeSubscriptionStatus } from "./billing";
import {
  clearSessionCookie,
  getSession,
  isSessionRevokedInMemory,
  revokeSession,
  setOAuthStateCookie,
} from "../services/session";
import {
  STRAVA_MISSING_ENV_VARS,
  STRAVA_OAUTH_SCOPE,
  buildStravaAuthUrl,
} from "../services/strava";

function getAppBaseUrl(): string {
  return (process.env.APP_URL?.trim() || "https://wittymiles.com").replace(
    /\/+$/,
    "",
  );
}

function getDefaultRedirectUri(): string {
  return (
    process.env.STRAVA_REDIRECT_URI?.trim() ||
    "https://api.wittymiles.com/api/strava/auth/callback"
  );
}

function wantsJson(c: {
  req: {
    query: (name: string) => string | undefined;
    header: (name: string) => string | undefined;
  };
}): boolean {
  if (c.req.query("format") === "json") return true;
  const accept = c.req.header("accept") ?? "";
  return accept.includes("application/json") && !accept.includes("text/html");
}

export const authRoutes = new Hono();

authRoutes.get("/me", async (c) => {
  const session = getSession(c);
  if (!session) {
    return c.json({
      authenticated: false,
      user: null,
    });
  }

  if (!isDatabaseConfigured()) {
    if (isSessionRevokedInMemory(session)) {
      clearSessionCookie(c);
    }
    return c.json({
      authenticated: false,
      user: null,
    });
  }

  const [userRow] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.userId))
    .limit(1);

  if (!userRow || userRow.sessionVersion !== session.sessionVersion) {
    clearSessionCookie(c);
    return c.json({
      authenticated: false,
      user: null,
    });
  }

  const [connection] = await db
    .select({
      athleteId: schema.stravaConnections.athleteId,
      scope: schema.stravaConnections.scope,
      athleteSummary: schema.stravaConnections.athleteSummary,
    })
    .from(schema.stravaConnections)
    .where(eq(schema.stravaConnections.userId, session.userId))
    .limit(1);

  const summary = connection?.athleteSummary ?? {};
  const athleteName =
    typeof summary.name === "string" && summary.name.trim().length > 0
      ? summary.name.trim()
      : userRow.displayName || (connection ? `Athlete ${connection.athleteId}` : "Athlete");

  const basePlan: PlanTier = userRow.plan === "pro" ? "pro" : "free";
  const subscriptionStatus = normalizeSubscriptionStatus(
    userRow.subscriptionStatus,
    basePlan === "pro" ? "active" : "canceled",
  );
  const entitlement = computeEntitlement({
    plan: basePlan,
    subscriptionStatus,
    trialEndsAt: userRow.trialEndsAt,
  });

  return c.json({
    authenticated: true,
    user: {
      id: userRow.id,
      displayName: userRow.displayName || athleteName,
      email: userRow.email ?? null,
      stravaAthleteId: userRow.stravaAthleteId ?? connection?.athleteId ?? null,
      athlete: connection
        ? {
            id: connection.athleteId,
            name: athleteName,
            username:
              typeof summary.username === "string" ? summary.username : null,
            profile:
              typeof summary.profile === "string" ? summary.profile : null,
          }
        : null,
      stravaConnected: Boolean(connection),
      plan: entitlement.plan,
      effectivePlan: entitlement.effectivePlan,
      subscriptionStatus: entitlement.subscriptionStatus,
      isTrialing: entitlement.isTrialing,
      trialDaysRemaining: entitlement.trialDaysRemaining,
      trialDurationDays: entitlement.trialDurationDays,
      priceUsdPerYear: entitlement.priceUsdPerYear,
      hasStripeCustomer: Boolean(userRow.stripeCustomerId),
      currentPeriodEnd: userRow.currentPeriodEnd?.toISOString() ?? null,
      trialEndsAt: userRow.trialEndsAt?.toISOString() ?? null,
    },
  });
});

authRoutes.get("/login", (c) => {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim();
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    if (wantsJson(c)) {
      return c.json(
        {
          error: "Strava credentials not configured",
          setupRequired: [...STRAVA_MISSING_ENV_VARS],
        },
        503,
      );
    }
    return c.redirect(`${getAppBaseUrl()}/dashboard?auth=unconfigured`, 302);
  }

  const state = setOAuthStateCookie(c);
  const url = buildStravaAuthUrl({
    clientId,
    redirectUri: getDefaultRedirectUri(),
    state,
    scope: STRAVA_OAUTH_SCOPE,
  });

  return c.redirect(url, 302);
});

authRoutes.post("/logout", async (c) => {
  await revokeSession(c);
  return c.json({ ok: true });
});
