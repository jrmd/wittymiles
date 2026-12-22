import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { Context } from "hono";
import { db, isDatabaseConfigured, schema } from "../db/index";

export const SESSION_COOKIE_NAME = "wm_session";
export const OAUTH_STATE_COOKIE_NAME = "wm_oauth_state";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const OAUTH_STATE_TTL_SECONDS = 10 * 60;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface SessionPayload {
  userId: string;
  athleteId: number;
  sessionVersion: number;
  iat: number;
  exp: number;
}

interface RawSessionClaims {
  sub?: unknown;
  aid?: unknown;
  sv?: unknown;
  iat?: unknown;
  exp?: unknown;
}

// Used only when DATABASE_URL is unset (e.g., unit tests running without Postgres)
const revokedSessionVersions = new Map<string, number>();

export function isSessionRevokedInMemory(session: SessionPayload): boolean {
  const revokedUpTo = revokedSessionVersions.get(session.userId) ?? 0;
  return session.sessionVersion <= revokedUpTo;
}

export function resetInMemorySessionRevocations(): void {
  revokedSessionVersions.clear();
}

function readSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  return secret ? secret : null;
}

export function getSessionSecret(): string {
  const secret = readSessionSecret();
  if (!secret) {
    throw new Error("SESSION_SECRET environment variable is not configured");
  }
  return secret;
}

function hmacHex(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data, "utf8").digest("hex");
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function signSessionToken(params: {
  userId: string;
  athleteId: number;
  sessionVersion?: number;
  nowSeconds?: number;
  ttlSeconds?: number;
}): string {
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttl = params.ttlSeconds ?? SESSION_TTL_SECONDS;
  const sessionVersion = params.sessionVersion ?? 1;
  const claims = {
    sub: params.userId,
    aid: params.athleteId,
    sv: sessionVersion,
    iat: now,
    exp: now + ttl,
  };
  const encoded = Buffer.from(JSON.stringify(claims), "utf8").toString(
    "base64url",
  );
  const signature = hmacHex(encoded, getSessionSecret());
  return `${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): SessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex !== token.lastIndexOf(".")) return null;

  const encoded = token.slice(0, dotIndex);
  const signature = token.slice(dotIndex + 1).toLowerCase();
  if (!encoded || !signature) return null;

  const secret = readSessionSecret();
  if (!secret) return null;

  const expected = hmacHex(encoded, secret);
  if (!safeEqualStrings(signature, expected)) return null;

  let claims: RawSessionClaims;
  try {
    const decoded = Buffer.from(encoded, "base64url").toString("utf8");
    claims = JSON.parse(decoded) as RawSessionClaims;
  } catch {
    return null;
  }

  if (
    typeof claims.sub !== "string" ||
    !UUID_REGEX.test(claims.sub) ||
    typeof claims.aid !== "number" ||
    !Number.isInteger(claims.aid) ||
    claims.aid <= 0 ||
    typeof claims.sv !== "number" ||
    !Number.isInteger(claims.sv) ||
    claims.sv < 1 ||
    typeof claims.iat !== "number" ||
    !Number.isFinite(claims.iat) ||
    typeof claims.exp !== "number" ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= nowSeconds
  ) {
    return null;
  }

  return {
    userId: claims.sub,
    athleteId: claims.aid,
    sessionVersion: claims.sv,
    iat: claims.iat,
    exp: claims.exp,
  };
}

export function parseCookies(
  cookieHeader: string | undefined,
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

export function getSession(c: Context): SessionPayload | null {
  const cookies = parseCookies(c.req.header("cookie"));
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

export async function getAuthenticatedSession(
  c: Context,
): Promise<SessionPayload | null> {
  const session = getSession(c);
  if (!session) return null;

  if (!isDatabaseConfigured()) {
    return isSessionRevokedInMemory(session) ? null : session;
  }

  const [userRow] = await db
    .select({ sessionVersion: schema.users.sessionVersion })
    .from(schema.users)
    .where(eq(schema.users.id, session.userId))
    .limit(1);

  if (!userRow || userRow.sessionVersion !== session.sessionVersion) {
    return null;
  }

  return session;
}

export async function revokeSession(c: Context): Promise<void> {
  const session = getSession(c);
  clearSessionCookie(c);
  if (!session) return;

  if (!isDatabaseConfigured()) {
    const prev = revokedSessionVersions.get(session.userId) ?? 0;
    if (session.sessionVersion > prev) {
      revokedSessionVersions.set(session.userId, session.sessionVersion);
    }
    return;
  }

  await db
    .update(schema.users)
    .set({
      sessionVersion: sql`${schema.users.sessionVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.users.id, session.userId),
        eq(schema.users.sessionVersion, session.sessionVersion),
      ),
    );
}

export function resolveCookieOptions(c: Context): {
  secure: boolean;
  domain?: string;
} {
  const appUrl = process.env.APP_URL?.trim() || "";
  const hostHeader = (
    c.req.header("x-forwarded-host") ||
    c.req.header("host") ||
    ""
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase() ?? "";
  const host = hostHeader.split(":")[0] ?? "";

  const isWittyMilesDomain =
    host === "wittymiles.com" ||
    host.endsWith(".wittymiles.com") ||
    appUrl.includes("://wittymiles.com") ||
    appUrl.includes(".wittymiles.com");

  if (isWittyMilesDomain) {
    return { secure: true, domain: ".wittymiles.com" };
  }

  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === ""
  ) {
    if (appUrl.startsWith("https://")) {
      return { secure: true };
    }
    return { secure: false };
  }

  const forwardedProto = c.req.header("x-forwarded-proto")?.toLowerCase() ?? "";
  const isHttps =
    forwardedProto === "https" ||
    c.req.url.startsWith("https://") ||
    appUrl.startsWith("https://");

  return { secure: isHttps };
}

export function buildSetCookieHeader(
  name: string,
  value: string,
  opts: { maxAge: number; secure: boolean; domain?: string },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    `Max-Age=${Math.max(0, Math.floor(opts.maxAge))}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (opts.domain) {
    parts.push(`Domain=${opts.domain}`);
  }
  if (opts.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function setSessionCookie(
  c: Context,
  params: { userId: string; athleteId: number; sessionVersion?: number },
): string {
  const token = signSessionToken(params);
  const cookieOpts = resolveCookieOptions(c);
  c.header(
    "Set-Cookie",
    buildSetCookieHeader(SESSION_COOKIE_NAME, token, {
      ...cookieOpts,
      maxAge: SESSION_TTL_SECONDS,
    }),
    { append: true },
  );
  return token;
}

export function clearSessionCookie(c: Context): void {
  const cookieOpts = resolveCookieOptions(c);
  c.header(
    "Set-Cookie",
    buildSetCookieHeader(SESSION_COOKIE_NAME, "", {
      ...cookieOpts,
      maxAge: 0,
    }),
    { append: true },
  );
  if (cookieOpts.domain) {
    c.header(
      "Set-Cookie",
      buildSetCookieHeader(SESSION_COOKIE_NAME, "", {
        secure: cookieOpts.secure,
        maxAge: 0,
      }),
      { append: true },
    );
  }
}

export function setOAuthStateCookie(c: Context): string {
  const state = randomBytes(16).toString("hex");
  const cookieOpts = resolveCookieOptions(c);
  c.header(
    "Set-Cookie",
    buildSetCookieHeader(OAUTH_STATE_COOKIE_NAME, state, {
      ...cookieOpts,
      maxAge: OAUTH_STATE_TTL_SECONDS,
    }),
    { append: true },
  );
  return state;
}

export function verifyAndClearOAuthState(
  c: Context,
  returnedState: string | undefined,
): boolean {
  const cookies = parseCookies(c.req.header("cookie"));
  const expectedState = cookies[OAUTH_STATE_COOKIE_NAME];

  if (!expectedState) {
    return false;
  }

  const cookieOpts = resolveCookieOptions(c);
  c.header(
    "Set-Cookie",
    buildSetCookieHeader(OAUTH_STATE_COOKIE_NAME, "", {
      ...cookieOpts,
      maxAge: 0,
    }),
    { append: true },
  );
  if (cookieOpts.domain) {
    c.header(
      "Set-Cookie",
      buildSetCookieHeader(OAUTH_STATE_COOKIE_NAME, "", {
        secure: cookieOpts.secure,
        maxAge: 0,
      }),
      { append: true },
    );
  }

  if (!returnedState) {
    return false;
  }

  return safeEqualStrings(expectedState, returnedState);
}
