import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import {
  ActivityInputSchema,
  DEFAULT_FREE_PROFILE,
  DEFAULT_PRO_PROFILE,
  SpruceProfileSchema,
  spruceActivity,
  type PlanTier,
  type SpruceProfile,
} from "@wittymiles/shared";

const PreviewRequestSchema = z.object({
  activity: ActivityInputSchema,
  profile: SpruceProfileSchema.optional(),
  plan: z.enum(["free", "pro"]).default("free"),
});

export const previewRoutes = new Hono();

previewRoutes.use(
  "*",
  bodyLimit({
    maxSize: 32 * 1024,
    onError: (c) =>
      c.json({ error: "Request body too large", code: "PAYLOAD_TOO_LARGE" }, 413),
  }),
);

previewRoutes.post("/", async (c) => {
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, 400);
  }

  const parsed = PreviewRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "Invalid preview request payload",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      400,
    );
  }

  const plan: PlanTier = parsed.data.plan;
  const profile: SpruceProfile =
    parsed.data.profile ??
    (plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE);

  const result = spruceActivity({
    activity: parsed.data.activity,
    profile,
    plan,
  });
  return c.json(result);
});
