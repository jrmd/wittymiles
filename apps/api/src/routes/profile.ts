import { Hono, type Context } from "hono";
import { eq, sql } from "drizzle-orm";
import {
  DEFAULT_FREE_PROFILE,
  DEFAULT_GOALS,
  SAMPLE_ACTIVITIES,
  SPRUCE_CATALOG,
  SpruceProfileSchema,
  spruceActivity,
  type PlanTier,
  type SpruceProfile,
} from "@wittymiles/shared";
import { db, isDatabaseConfigured, schema } from "../db/index";
import { getAuthenticatedSession } from "../services/session";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

async function resolveAuthorizedUserId(
  c: Context,
  paramUserId: string,
): Promise<
  | { ok: true; userId: string }
  | { ok: false; status: 400 | 401 | 403; error: string; code: string }
> {
  if (paramUserId === "demo") {
    return { ok: true, userId: "demo" };
  }

  if (paramUserId === "me") {
    const session = await getAuthenticatedSession(c);
    if (!session) {
      return {
        ok: false,
        status: 401,
        error: "Authentication required",
        code: "UNAUTHORIZED",
      };
    }
    return { ok: true, userId: session.userId };
  }

  if (!isUuid(paramUserId)) {
    return {
      ok: false,
      status: 400,
      error: "Invalid userId; expected 'me', UUID, or 'demo'",
      code: "INVALID_USER_ID",
    };
  }

  const session = await getAuthenticatedSession(c);
  if (!session) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required",
      code: "UNAUTHORIZED",
    };
  }

  if (session.userId !== paramUserId) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden",
      code: "FORBIDDEN",
    };
  }

  return { ok: true, userId: paramUserId };
}

export function dbRowToSpruceProfile(
  row: typeof schema.spruceProfiles.$inferSelect,
): SpruceProfile {
  const enabledIds = new Set(row.modules);
  const catalogById = new Map(SPRUCE_CATALOG.map((def) => [def.id, def]));

  let modules: Array<{ id: string; enabled: boolean; options?: Record<string, unknown> }>;

  if (Array.isArray(row.moduleConfigs) && row.moduleConfigs.length > 0) {
    const ordered: Array<{
      id: string;
      enabled: boolean;
      options?: Record<string, unknown>;
    }> = [];
    const seenIds = new Set<string>();

    for (const entry of row.moduleConfigs) {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof entry.id !== "string" ||
        typeof entry.enabled !== "boolean"
      ) {
        continue;
      }
      if (!catalogById.has(entry.id as (typeof SPRUCE_CATALOG)[number]["id"])) {
        continue;
      }
      if (seenIds.has(entry.id)) {
        continue;
      }
      seenIds.add(entry.id);

      const cleanEntry: {
        id: string;
        enabled: boolean;
        options?: Record<string, unknown>;
      } = {
        id: entry.id,
        enabled: entry.enabled,
      };
      if (
        entry.options &&
        typeof entry.options === "object" &&
        !Array.isArray(entry.options)
      ) {
        cleanEntry.options = entry.options;
      }
      ordered.push(cleanEntry);
    }

    if (ordered.length > 0) {
      for (const def of SPRUCE_CATALOG) {
        if (!seenIds.has(def.id)) {
          ordered.push({ id: def.id, enabled: false });
        }
      }
      modules = ordered;
    } else {
      modules = SPRUCE_CATALOG.map((def) => ({
        id: def.id,
        enabled: enabledIds.has(def.id),
      }));
    }
  } else {
    modules = SPRUCE_CATALOG.map((def) => ({
      id: def.id,
      enabled: enabledIds.has(def.id),
    }));
  }

  const candidate = {
    enabled: row.enabled,
    tone: row.tone,
    unitSystem: row.unitSystem,
    titleMode: row.titleMode,
    descriptionMode: row.descriptionMode === "replace" ? "replace" : "append",
    protectCustomTitles: row.protectCustomTitles ?? true,
    modules,
    customFooter: row.customFooter ?? undefined,
    showWatermark: row.showWatermark ?? true,
    sportFilters: row.sportFilters,
    goals: row.goals ?? DEFAULT_GOALS,
  };

  const parsed = SpruceProfileSchema.safeParse(candidate);
  if (parsed.success) {
    return {
      ...parsed.data,
      protectCustomTitles: parsed.data.protectCustomTitles ?? true,
      goals: parsed.data.goals ?? DEFAULT_GOALS,
    };
  }
  return {
    ...DEFAULT_FREE_PROFILE,
    protectCustomTitles: DEFAULT_FREE_PROFILE.protectCustomTitles ?? true,
    goals: DEFAULT_FREE_PROFILE.goals ?? DEFAULT_GOALS,
  };
}

function buildDemoActivities() {
  const now = Date.now();
  return SAMPLE_ACTIVITIES.map((preset, index) => {
    const spruced = spruceActivity({
      activity: preset.activity,
      profile: DEFAULT_FREE_PROFILE,
      plan: "free",
    });
    const createdAt = new Date(now - index * 1000 * 60 * 60 * 18).toISOString();
    return {
      id: `demo-${preset.id}`,
      stravaActivityId: 9000000000 + index,
      sportType: preset.activity.sportType,
      distanceMeters: Math.round(preset.activity.distanceMeters),
      movingTimeSeconds: Math.round(preset.activity.movingTimeSeconds),
      elevationGainMeters: Math.round(preset.activity.totalElevationGainMeters),
      activityStartedAt: preset.activity.startDateIso ?? null,
      maxSpeedMps: String(preset.activity.maxSpeedMps),
      originalTitle: preset.activity.name,
      sprucedTitle: spruced.title,
      originalDescription: preset.activity.existingDescription ?? "",
      sprucedDescription: spruced.description,
      modulesApplied: spruced.modulesApplied,
      watermarkApplied: spruced.watermarkApplied,
      status: "demo" as const,
      createdAt,
    };
  });
}

export const profileRoutes = new Hono();

profileRoutes.get("/profile/:userId", async (c) => {
  const auth = await resolveAuthorizedUserId(c, c.req.param("userId"));
  if (!auth.ok) {
    return c.json({ error: auth.error, code: auth.code }, auth.status);
  }
  const userId = auth.userId;

  if (userId === "demo") {
    return c.json({
      userId: "demo",
      plan: "free" satisfies PlanTier,
      profile: {
        ...DEFAULT_FREE_PROFILE,
        goals: DEFAULT_FREE_PROFILE.goals ?? DEFAULT_GOALS,
      },
      persisted: false,
    });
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

  const [profileRow] = await db
    .select()
    .from(schema.spruceProfiles)
    .where(eq(schema.spruceProfiles.userId, userId))
    .limit(1);

  const plan: PlanTier = userRow.plan === "pro" ? "pro" : "free";

  return c.json({
    userId,
    plan,
    profile: profileRow
      ? dbRowToSpruceProfile(profileRow)
      : {
          ...DEFAULT_FREE_PROFILE,
          goals: DEFAULT_FREE_PROFILE.goals ?? DEFAULT_GOALS,
        },
    persisted: Boolean(profileRow),
  });
});

profileRoutes.put("/profile/:userId", async (c) => {
  const auth = await resolveAuthorizedUserId(c, c.req.param("userId"));
  if (!auth.ok) {
    return c.json({ error: auth.error, code: auth.code }, auth.status);
  }
  const userId = auth.userId;

  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = SpruceProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "Invalid spruce profile payload",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      400,
    );
  }

  const profile: SpruceProfile = {
    ...parsed.data,
    descriptionMode: parsed.data.descriptionMode ?? "append",
    showWatermark: parsed.data.showWatermark ?? true,
    protectCustomTitles: parsed.data.protectCustomTitles ?? true,
    goals: parsed.data.goals ?? DEFAULT_GOALS,
  };

  if (userId === "demo") {
    return c.json({
      ok: true,
      persisted: false,
      profile,
    });
  }

  if (!isDatabaseConfigured()) {
    return c.json(
      { error: "Database not configured", code: "DB_UNCONFIGURED" },
      503,
    );
  }

  const enabledModules = profile.modules
    .filter((mod) => mod.enabled)
    .map((mod) => mod.id);

  const moduleConfigs = profile.modules.map((mod) =>
    mod.options !== undefined
      ? { id: mod.id, enabled: mod.enabled, options: mod.options }
      : { id: mod.id, enabled: mod.enabled },
  );

  await db
    .insert(schema.spruceProfiles)
    .values({
      userId,
      enabled: profile.enabled,
      tone: profile.tone,
      unitSystem: profile.unitSystem,
      titleMode: profile.titleMode,
      descriptionMode: profile.descriptionMode ?? "append",
      protectCustomTitles: profile.protectCustomTitles ?? true,
      modules: enabledModules,
      moduleConfigs,
      customFooter: profile.customFooter ?? null,
      showWatermark: profile.showWatermark ?? true,
      sportFilters: profile.sportFilters,
      goals: profile.goals as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.spruceProfiles.userId,
      set: {
        enabled: profile.enabled,
        tone: profile.tone,
        unitSystem: profile.unitSystem,
        titleMode: profile.titleMode,
        descriptionMode: profile.descriptionMode ?? "append",
        protectCustomTitles: profile.protectCustomTitles ?? true,
        modules: enabledModules,
        moduleConfigs,
        customFooter: profile.customFooter ?? null,
        showWatermark: profile.showWatermark ?? true,
        sportFilters: profile.sportFilters,
        goals: profile.goals as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  return c.json({
    ok: true,
    persisted: true,
    profile,
  });
});

profileRoutes.get("/activities/:userId", async (c) => {
  const auth = await resolveAuthorizedUserId(c, c.req.param("userId"));
  if (!auth.ok) {
    return c.json({ error: auth.error, code: auth.code }, auth.status);
  }
  const userId = auth.userId;

  if (userId === "demo") {
    return c.json({
      userId: "demo",
      source: "demo",
      activities: buildDemoActivities(),
    });
  }

  if (!isDatabaseConfigured()) {
    return c.json(
      { error: "Database not configured", code: "DB_UNCONFIGURED" },
      503,
    );
  }

  const rows = await db
    .select({
      id: schema.activitySpruces.id,
      userId: schema.activitySpruces.userId,
      stravaActivityId: schema.activitySpruces.stravaActivityId,
      originalTitle: schema.activitySpruces.originalTitle,
      sprucedTitle: schema.activitySpruces.sprucedTitle,
      originalDescription: schema.activitySpruces.originalDescription,
      sprucedDescription: schema.activitySpruces.sprucedDescription,
      sportType: schema.activitySpruces.sportType,
      distanceMeters: schema.activitySpruces.distanceMeters,
      movingTimeSeconds: schema.activitySpruces.movingTimeSeconds,
      elevationGainMeters: schema.activitySpruces.elevationGainMeters,
      activityStartedAt: schema.activitySpruces.activityStartedAt,
      maxSpeedMps: schema.activitySpruces.maxSpeedMps,
      modulesApplied: schema.activitySpruces.modulesApplied,
      watermarkApplied: schema.activitySpruces.watermarkApplied,
      status: schema.activitySpruces.status,
      errorMessage: schema.activitySpruces.errorMessage,
      stravaUpdatedAt: schema.activitySpruces.stravaUpdatedAt,
      createdAt: schema.activitySpruces.createdAt,
    })
    .from(schema.activitySpruces)
    .where(eq(schema.activitySpruces.userId, userId))
    .orderBy(
      sql`COALESCE(${schema.activitySpruces.activityStartedAt}, ${schema.activitySpruces.createdAt}) DESC`,
    )
    .limit(50);

  return c.json({
    userId,
    source: "database",
    activities: rows,
  });
});
