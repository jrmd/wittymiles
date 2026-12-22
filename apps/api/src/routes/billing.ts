import { createHmac, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  PRO_ANNUAL_PRICE_USD,
  SubscriptionStatusSchema,
  TRIAL_DURATION_DAYS,
  computeEntitlement,
  type PlanTier,
  type SubscriptionStatus,
} from "@wittymiles/shared";
import { db, isDatabaseConfigured, schema } from "../db/index";
import { isAllowedRedirectUrl } from "../services/origins";
import { getAuthenticatedSession } from "../services/session";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const STRIPE_SETUP_REQUIRED = [
  "STRIPE_SECRET_KEY",
  "STRIPE_PRICE_ID",
  "STRIPE_WEBHOOK_SECRET",
] as const;

const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function normalizeSubscriptionStatus(
  value: string | null | undefined,
  fallback: SubscriptionStatus = "trialing",
): SubscriptionStatus {
  if (!value) {
    return fallback;
  }
  const parsed = SubscriptionStatusSchema.safeParse(value);
  if (parsed.success) {
    return parsed.data;
  }
  if (value === "unpaid" || value === "incomplete_expired" || value === "paused") {
    return "canceled";
  }
  if (value === "incomplete") {
    return "past_due";
  }
  return fallback;
}

function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_PRICE_ID?.trim(),
  );
}

function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): { valid: true } | { valid: false; reason: string } {
  if (!signatureHeader || !signatureHeader.trim()) {
    return { valid: false, reason: "Missing Stripe-Signature header" };
  }

  let timestamp: number | null = null;
  const v1Signatures: string[] = [];

  for (const part of signatureHeader.split(",")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const value = part.slice(eqIndex + 1).trim();

    if (key === "t") {
      const parsed = Number(value);
      if (Number.isFinite(parsed) && parsed > 0) {
        timestamp = parsed;
      }
    } else if (key === "v1" && value.length > 0) {
      v1Signatures.push(value.toLowerCase());
    }
  }

  if (timestamp === null || v1Signatures.length === 0) {
    return { valid: false, reason: "Malformed Stripe-Signature header" };
  }

  if (Math.abs(nowSeconds - timestamp) > STRIPE_SIGNATURE_TOLERANCE_SECONDS) {
    return {
      valid: false,
      reason: "Stripe-Signature timestamp outside 5-minute tolerance",
    };
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  for (const candidate of v1Signatures) {
    const candidateBuf = Buffer.from(candidate, "utf8");
    if (
      candidateBuf.length === expectedBuf.length &&
      timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return { valid: true };
    }
  }

  return { valid: false, reason: "Invalid Stripe-Signature" };
}

const CheckoutRequestSchema = z.object({
  userId: z.string().min(1).optional(),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  customerEmail: z.string().email().optional(),
  email: z.string().email().optional(),
});

const PortalRequestSchema = z.object({
  userId: z.string().min(1).optional(),
  customerId: z.string().min(1).optional(),
  returnUrl: z.string().url().optional(),
});

interface StripeEventPayload {
  id?: string;
  type: string;
  data?: {
    object?: Record<string, unknown>;
  };
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function asUnixTimestampDate(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return new Date(value * 1000);
  }
  return null;
}

function extractPriceId(subscription: Record<string, unknown>): string | null {
  const items = subscription.items;
  if (!items || typeof items !== "object") return null;
  const data = (items as { data?: unknown }).data;
  if (!Array.isArray(data) || data.length === 0) return null;
  const first = data[0];
  if (!first || typeof first !== "object") return null;
  const price = (first as { price?: unknown }).price;
  if (!price || typeof price !== "object") return null;
  return asNonEmptyString((price as { id?: unknown }).id);
}

function extractMetadataUserId(obj: Record<string, unknown>): string | null {
  const metadata = obj.metadata;
  if (metadata && typeof metadata === "object") {
    const fromMeta = asNonEmptyString(
      (metadata as Record<string, unknown>).userId,
    );
    if (fromMeta) return fromMeta;
  }
  return asNonEmptyString(obj.client_reference_id);
}

function buildStripeUnconfiguredResponse() {
  return {
    error: "Stripe credentials not configured",
    setupRequired: [...STRIPE_SETUP_REQUIRED],
    priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
    trialDurationDays: TRIAL_DURATION_DAYS,
  };
}

async function updateUserByStripeLookup(params: {
  stripeSubscriptionId: string | null;
  stripeCustomerId: string | null;
  userId: string | null;
  updates: Partial<typeof schema.users.$inferInsert>;
}): Promise<boolean> {
  const { stripeSubscriptionId, stripeCustomerId, userId, updates } = params;

  if (stripeSubscriptionId) {
    const updated = await db
      .update(schema.users)
      .set(updates)
      .where(eq(schema.users.stripeSubscriptionId, stripeSubscriptionId))
      .returning({ id: schema.users.id });
    if (updated.length > 0) return true;
  }

  if (stripeCustomerId) {
    const updated = await db
      .update(schema.users)
      .set(updates)
      .where(eq(schema.users.stripeCustomerId, stripeCustomerId))
      .returning({ id: schema.users.id });
    if (updated.length > 0) return true;
  }

  if (userId && isUuid(userId)) {
    const updated = await db
      .update(schema.users)
      .set(updates)
      .where(eq(schema.users.id, userId))
      .returning({ id: schema.users.id });
    if (updated.length > 0) return true;
  }

  return false;
}

export const billingRoutes = new Hono();
export { billingRoutes as billingRouter };

billingRoutes.get("/status/:userId", async (c) => {
  const paramUserId = c.req.param("userId");
  const stripeConfigured = isStripeConfigured();

  if (paramUserId === "demo") {
    return c.json({
      userId: "demo",
      plan: "pro" satisfies PlanTier,
      effectivePlan: "pro" satisfies PlanTier,
      subscriptionStatus: "trialing" satisfies SubscriptionStatus,
      isTrialing: true,
      trialDaysRemaining: TRIAL_DURATION_DAYS,
      trialDurationDays: TRIAL_DURATION_DAYS,
      priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
      cardRequiredForTrial: false,
      stripeConfigured,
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
    return c.json(
      { error: "Database not configured", code: "DB_UNCONFIGURED" },
      503,
    );
  }

  const [userRow] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  if (!userRow) {
    return c.json({ error: "User not found", code: "NOT_FOUND" }, 404);
  }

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
    userId,
    ...entitlement,
    trialStartsAt: userRow.trialStartsAt?.toISOString() ?? null,
    trialEndsAt: userRow.trialEndsAt?.toISOString() ?? null,
    currentPeriodEnd: userRow.currentPeriodEnd?.toISOString() ?? null,
    hasStripeCustomer: Boolean(userRow.stripeCustomerId),
    stripeConfigured,
  });
});

billingRoutes.post("/checkout", async (c) => {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const stripePriceId = process.env.STRIPE_PRICE_ID?.trim();

  if (!stripeSecretKey || !stripePriceId) {
    return c.json(buildStripeUnconfiguredResponse(), 503);
  }

  const session = await getAuthenticatedSession(c);
  if (!session) {
    return c.json(
      { error: "Authentication required", code: "UNAUTHORIZED" },
      401,
    );
  }

  let rawBody: unknown = {};
  try {
    const text = await c.req.text();
    rawBody = text.trim() ? JSON.parse(text) : {};
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = CheckoutRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "Invalid checkout request payload",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      400,
    );
  }

  // Always bind Checkout to the authenticated session userId
  const userId = session.userId;
  const { customerEmail, email } = parsed.data;
  const appBaseUrl = (
    process.env.APP_URL?.trim() || "https://wittymiles.com"
  ).replace(/\/+$/, "");
  if (parsed.data.successUrl && !isAllowedRedirectUrl(parsed.data.successUrl)) {
    return c.json(
      {
        error: "Invalid successUrl: origin not allowed",
        code: "INVALID_REDIRECT_URL",
      },
      400,
    );
  }
  if (parsed.data.cancelUrl && !isAllowedRedirectUrl(parsed.data.cancelUrl)) {
    return c.json(
      {
        error: "Invalid cancelUrl: origin not allowed",
        code: "INVALID_REDIRECT_URL",
      },
      400,
    );
  }
  const successUrl =
    parsed.data.successUrl ??
    (process.env.STRIPE_SUCCESS_URL?.trim() ||
      `${appBaseUrl}/dashboard?tab=connections&billing=success&session_id={CHECKOUT_SESSION_ID}`);
  const cancelUrl =
    parsed.data.cancelUrl ??
    (process.env.STRIPE_CANCEL_URL?.trim() ||
      `${appBaseUrl}/dashboard?tab=connections&billing=canceled`);

  const params = new URLSearchParams({
    mode: "subscription",
    allow_promotion_codes: "true",
    "line_items[0][price]": stripePriceId,
    "line_items[0][quantity]": "1",
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: userId,
    "metadata[userId]": userId,
    "subscription_data[metadata][userId]": userId,
  });

  let existingCustomerId: string | null = null;
  let resolvedEmail = customerEmail ?? email ?? null;

  if (isDatabaseConfigured() && isUuid(userId)) {
    const [userRow] = await db
      .select({
        stripeCustomerId: schema.users.stripeCustomerId,
        email: schema.users.email,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (userRow?.stripeCustomerId) {
      existingCustomerId = userRow.stripeCustomerId;
    } else if (!resolvedEmail && userRow?.email) {
      resolvedEmail = userRow.email;
    }
  }

  if (existingCustomerId) {
    params.set("customer", existingCustomerId);
  } else if (resolvedEmail) {
    params.set("customer_email", resolvedEmail);
  }

  const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const payload = (await stripeRes.json().catch(() => null)) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  } | null;

  if (!stripeRes.ok || !payload?.id || !payload?.url) {
    return c.json(
      {
        error: payload?.error?.message || "Failed to create Stripe Checkout session",
        code: "STRIPE_CHECKOUT_ERROR",
      },
      502,
    );
  }

  return c.json({
    url: payload.url,
    sessionId: payload.id,
  });
});

billingRoutes.post("/portal", async (c) => {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecretKey) {
    return c.json(buildStripeUnconfiguredResponse(), 503);
  }

  const session = await getAuthenticatedSession(c);
  if (!session) {
    return c.json(
      { error: "Authentication required", code: "UNAUTHORIZED" },
      401,
    );
  }

  let rawBody: unknown = {};
  try {
    const text = await c.req.text();
    rawBody = text.trim() ? JSON.parse(text) : {};
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = PortalRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "Invalid billing portal request payload",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      400,
    );
  }

  const appBaseUrl = (
    process.env.APP_URL?.trim() || "https://wittymiles.com"
  ).replace(/\/+$/, "");
  if (parsed.data.returnUrl && !isAllowedRedirectUrl(parsed.data.returnUrl)) {
    return c.json(
      {
        error: "Invalid returnUrl: origin not allowed",
        code: "INVALID_REDIRECT_URL",
      },
      400,
    );
  }
  const returnUrl =
    parsed.data.returnUrl ?? `${appBaseUrl}/dashboard?tab=connections`;

  // Always look up the Stripe customer from the authenticated session user
  let customerId: string | null = null;
  if (isDatabaseConfigured()) {
    const [userRow] = await db
      .select({ stripeCustomerId: schema.users.stripeCustomerId })
      .from(schema.users)
      .where(eq(schema.users.id, session.userId))
      .limit(1);
    customerId = userRow?.stripeCustomerId ?? null;
  }

  if (!customerId) {
    return c.json(
      {
        error: "No Stripe customer found for billing portal session",
        code: "MISSING_STRIPE_CUSTOMER",
      },
      400,
    );
  }

  const params = new URLSearchParams({
    customer: customerId,
    return_url: returnUrl,
  });

  const stripeRes = await fetch(
    "https://api.stripe.com/v1/billing_portal/sessions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    },
  );

  const payload = (await stripeRes.json().catch(() => null)) as {
    url?: string;
    error?: { message?: string };
  } | null;

  if (!stripeRes.ok || !payload?.url) {
    return c.json(
      {
        error:
          payload?.error?.message || "Failed to create Stripe billing portal session",
        code: "STRIPE_PORTAL_ERROR",
      },
      502,
    );
  }

  return c.json({
    url: payload.url,
  });
});

billingRoutes.post("/webhook", async (c) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return c.json(
      {
        error: "Stripe webhook secret not configured",
        setupRequired: [...STRIPE_SETUP_REQUIRED],
        priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
        trialDurationDays: TRIAL_DURATION_DAYS,
      },
      503,
    );
  }

  const rawBody = await c.req.text();
  const signatureHeader = c.req.header("stripe-signature");
  const verification = verifyStripeSignature(
    rawBody,
    signatureHeader,
    webhookSecret,
  );

  if (!verification.valid) {
    return c.json(
      {
        error: verification.reason,
        code: "INVALID_STRIPE_SIGNATURE",
      },
      400,
    );
  }

  let event: StripeEventPayload;
  try {
    event = JSON.parse(rawBody) as StripeEventPayload;
  } catch {
    return c.json({ error: "Invalid JSON payload", code: "INVALID_JSON" }, 400);
  }

  if (!event || typeof event.type !== "string") {
    return c.json(
      { error: "Invalid Stripe event payload", code: "INVALID_EVENT" },
      400,
    );
  }

  const obj = event.data?.object ?? {};

  if (!isDatabaseConfigured()) {
    return c.json({
      ok: true,
      received: true,
      persisted: false,
      eventType: event.type,
    });
  }

  const now = new Date();

  switch (event.type) {
    case "checkout.session.completed": {
      const userId = extractMetadataUserId(obj);
      const stripeCustomerId = asNonEmptyString(obj.customer);
      const stripeSubscriptionId = asNonEmptyString(obj.subscription);
      const updates: Partial<typeof schema.users.$inferInsert> = {
        plan: "pro",
        subscriptionStatus: "active",
        updatedAt: now,
      };
      if (stripeCustomerId) updates.stripeCustomerId = stripeCustomerId;
      if (stripeSubscriptionId) {
        updates.stripeSubscriptionId = stripeSubscriptionId;
      }

      await updateUserByStripeLookup({
        stripeSubscriptionId,
        stripeCustomerId,
        userId,
        updates,
      });
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const stripeSubscriptionId = asNonEmptyString(obj.id);
      const stripeCustomerId = asNonEmptyString(obj.customer);
      const rawStatus = asNonEmptyString(obj.status) ?? "canceled";
      const stripePriceId = extractPriceId(obj);
      const currentPeriodEnd = asUnixTimestampDate(obj.current_period_end);
      const userId = extractMetadataUserId(obj);

      const isEntitled = rawStatus === "active" || rawStatus === "trialing";
      const normalizedStatus = normalizeSubscriptionStatus(
        rawStatus,
        isEntitled ? "active" : "canceled",
      );
      const updates: Partial<typeof schema.users.$inferInsert> = {
        plan: isEntitled ? "pro" : "free",
        subscriptionStatus: normalizedStatus,
        updatedAt: now,
      };
      if (stripeCustomerId) updates.stripeCustomerId = stripeCustomerId;
      if (stripeSubscriptionId) {
        updates.stripeSubscriptionId = stripeSubscriptionId;
      }
      if (stripePriceId) updates.stripePriceId = stripePriceId;
      if (currentPeriodEnd) updates.currentPeriodEnd = currentPeriodEnd;

      await updateUserByStripeLookup({
        stripeSubscriptionId,
        stripeCustomerId,
        userId,
        updates,
      });
      break;
    }

    case "customer.subscription.deleted": {
      const stripeSubscriptionId = asNonEmptyString(obj.id);
      const stripeCustomerId = asNonEmptyString(obj.customer);
      const currentPeriodEnd = asUnixTimestampDate(obj.current_period_end);
      const userId = extractMetadataUserId(obj);

      const updates: Partial<typeof schema.users.$inferInsert> = {
        plan: "free",
        subscriptionStatus: "canceled",
        updatedAt: now,
      };
      if (currentPeriodEnd) updates.currentPeriodEnd = currentPeriodEnd;

      await updateUserByStripeLookup({
        stripeSubscriptionId,
        stripeCustomerId,
        userId,
        updates,
      });
      break;
    }

    case "invoice.payment_failed": {
      const stripeCustomerId = asNonEmptyString(obj.customer);
      const stripeSubscriptionId = asNonEmptyString(obj.subscription);
      const userId = extractMetadataUserId(obj);

      const updates: Partial<typeof schema.users.$inferInsert> = {
        subscriptionStatus: "past_due",
        updatedAt: now,
      };

      await updateUserByStripeLookup({
        stripeSubscriptionId,
        stripeCustomerId,
        userId,
        updates,
      });
      break;
    }

    case "invoice.payment_succeeded": {
      const stripeCustomerId = asNonEmptyString(obj.customer);
      const stripeSubscriptionId = asNonEmptyString(obj.subscription);
      const userId = extractMetadataUserId(obj);

      const updates: Partial<typeof schema.users.$inferInsert> = {
        plan: "pro",
        subscriptionStatus: "active",
        updatedAt: now,
      };

      await updateUserByStripeLookup({
        stripeSubscriptionId,
        stripeCustomerId,
        userId,
        updates,
      });
      break;
    }

    default:
      break;
  }

  return c.json({
    ok: true,
    received: true,
    persisted: true,
    eventType: event.type,
  });
});
