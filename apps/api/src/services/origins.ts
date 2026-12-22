const STATIC_ALLOWED_ORIGINS = [
  "https://wittymiles.com",
  "https://www.wittymiles.com",
] as const;

const DEV_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
] as const;

function parseAllowedOrigin(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol === "https:") {
    return parsed.origin;
  }

  if (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return parsed.origin;
  }

  return null;
}

function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>(STATIC_ALLOWED_ORIGINS);

  if (process.env.NODE_ENV !== "production") {
    for (const devOrigin of DEV_ALLOWED_ORIGINS) {
      origins.add(devOrigin);
    }
  }

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    const parsedAppOrigin = parseAllowedOrigin(appUrl);
    if (parsedAppOrigin) {
      origins.add(parsedAppOrigin);
    }
  }

  const extraOrigins = process.env.CORS_ALLOWED_ORIGINS?.trim();
  if (extraOrigins) {
    for (const candidate of extraOrigins.split(",")) {
      const parsedOrigin = parseAllowedOrigin(candidate);
      if (parsedOrigin) {
        origins.add(parsedOrigin);
      }
    }
  }

  return origins;
}

export function resolveAllowedOrigin(origin: string): string | null {
  if (!origin) return null;
  return getAllowedOrigins().has(origin) ? origin : null;
}

export function isAllowedRedirectUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }

  return resolveAllowedOrigin(parsed.origin) !== null;
}
