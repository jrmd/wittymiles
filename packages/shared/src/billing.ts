import type { EntitlementSummary, PlanTier, SubscriptionStatus } from "./types";

export const TRIAL_DURATION_DAYS = 28;
export const PRO_ANNUAL_PRICE_USD = 8;

const MS_PER_DAY = 86_400_000;

export interface ComputeEntitlementInput {
  plan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: Date | string | number | null;
  now?: Date | string | number;
}

function toTimestampMs(value: Date | string | number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Computes a user's effective billing entitlement including the 4-week (28-day)
 * no-card-required free trial window.
 */
export function computeEntitlement(input: ComputeEntitlementInput): EntitlementSummary {
  const { plan, subscriptionStatus, trialEndsAt, now } = input;
  const nowMs = toTimestampMs(now) ?? Date.now();
  const trialEndsMs = toTimestampMs(trialEndsAt);

  // Paid active subscription always grants Pro without trialing state.
  if (subscriptionStatus === "active") {
    return {
      plan,
      effectivePlan: "pro",
      subscriptionStatus,
      isTrialing: false,
      trialDaysRemaining: 0,
      trialDurationDays: TRIAL_DURATION_DAYS,
      priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
      cardRequiredForTrial: false,
    };
  }

  // Active no-card free trial grants full Pro access until trialEndsAt.
  if (
    trialEndsMs !== null &&
    trialEndsMs > nowMs &&
    subscriptionStatus !== "canceled"
  ) {
    const remainingMs = trialEndsMs - nowMs;
    const trialDaysRemaining = Math.max(1, Math.ceil(remainingMs / MS_PER_DAY));
    return {
      plan,
      effectivePlan: "pro",
      subscriptionStatus,
      isTrialing: true,
      trialDaysRemaining,
      trialDurationDays: TRIAL_DURATION_DAYS,
      priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
      cardRequiredForTrial: false,
    };
  }

  // Expired trial, canceled, or past_due without an active paid subscription falls back to Free.
  const hasExpiredTrial = trialEndsMs !== null && trialEndsMs <= nowMs;
  if (
    plan === "pro" &&
    !hasExpiredTrial &&
    subscriptionStatus !== "canceled" &&
    subscriptionStatus !== "past_due" &&
    subscriptionStatus !== "trialing"
  ) {
    return {
      plan,
      effectivePlan: "pro",
      subscriptionStatus,
      isTrialing: false,
      trialDaysRemaining: 0,
      trialDurationDays: TRIAL_DURATION_DAYS,
      priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
      cardRequiredForTrial: false,
    };
  }

  return {
    plan,
    effectivePlan: "free",
    subscriptionStatus,
    isTrialing: false,
    trialDaysRemaining: 0,
    trialDurationDays: TRIAL_DURATION_DAYS,
    priceUsdPerYear: PRO_ANNUAL_PRICE_USD,
    cardRequiredForTrial: false,
  };
}
