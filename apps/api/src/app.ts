import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { isDatabaseConfigured, pingDatabase } from "./db/index";
import { authRoutes } from "./routes/auth";
import { billingRoutes } from "./routes/billing";
import { catalogRoutes } from "./routes/catalog";
import { previewRoutes } from "./routes/preview";
import { profileRoutes } from "./routes/profile";
import { stravaRoutes } from "./routes/strava";
import { resolveAllowedOrigin } from "./services/origins";

export const app = new Hono();

// Baseline security headers and structured JSON request logging middleware
app.use("*", async (c, next) => {
  const startedAt = Date.now();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains",
  );
  await next();
  const durationMs = Date.now() - startedAt;
  console.log(
    JSON.stringify({
      level: "info",
      service: "wittymiles-api",
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs,
      timestamp: new Date().toISOString(),
    }),
  );
});

// CORS middleware
app.use(
  "*",
  cors({
    origin: (origin) => resolveAllowedOrigin(origin),
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    maxAge: 86400,
  }),
);

// Global error handler
app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json(
      {
        error: err.message,
        code: `HTTP_${err.status}`,
      },
      err.status,
    );
  }

  console.error(
    JSON.stringify({
      level: "error",
      service: "wittymiles-api",
      method: c.req.method,
      path: c.req.path,
      message: err instanceof Error ? err.message : String(err),
      timestamp: new Date().toISOString(),
    }),
  );

  return c.json(
    {
      error: "Internal server error",
      code: "INTERNAL_ERROR",
    },
    500,
  );
});

// 404 handler
app.notFound((c) => {
  return c.json(
    {
      error: `Route not found: ${c.req.method} ${c.req.path}`,
      code: "NOT_FOUND",
    },
    404,
  );
});

// Root metadata route
app.get("/", (c) => {
  return c.json({
    service: "wittymiles-api",
    status: "ok",
    version: "0.1.0",
    endpoints: [
      "GET /",
      "GET /health",
      "GET /api/catalog",
      "POST /api/preview",
      "GET /api/auth/me",
      "GET /api/auth/login",
      "POST /api/auth/logout",
      "GET /api/strava/status/:userId",
      "GET /api/strava/auth/url",
      "GET /api/strava/auth/callback",
      "GET /api/strava/webhook",
      "POST /api/strava/webhook",
      "GET /api/profile/:userId",
      "PUT /api/profile/:userId",
      "GET /api/activities/:userId",
      "GET /api/billing/status/:userId",
      "POST /api/billing/checkout",
      "POST /api/billing/portal",
      "POST /api/billing/webhook",
    ],
  });
});

// Health check route
app.get("/health", async (c) => {
  const configured = isDatabaseConfigured();
  let dbOk = false;

  if (configured) {
    try {
      dbOk = await pingDatabase();
    } catch {
      dbOk = false;
    }
  }

  return c.json({
    ok: true,
    service: "wittymiles-api",
    db: dbOk ? "connected" : configured ? "unreachable" : "unconfigured",
    timestamp: new Date().toISOString(),
  });
});

// Global API request body size limit
app.use(
  "/api/*",
  bodyLimit({
    maxSize: 256 * 1024,
    onError: (c) =>
      c.json({ error: "Request body too large", code: "PAYLOAD_TOO_LARGE" }, 413),
  }),
);

// Mount feature routes
app.route("/api/auth", authRoutes);
app.route("/api/catalog", catalogRoutes);
app.route("/api/preview", previewRoutes);
app.route("/api/strava", stravaRoutes);
app.route("/api/billing", billingRoutes);
app.route("/api", profileRoutes);
