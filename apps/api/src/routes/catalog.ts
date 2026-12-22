import { Hono } from "hono";
import {
  FREE_WATERMARK_TEXT,
  SAMPLE_ACTIVITIES,
  SPRUCE_CATALOG,
  TONE_PRESETS,
} from "@wittymiles/shared";

export const catalogRoutes = new Hono();

catalogRoutes.get("/", (c) => {
  return c.json({
    modules: SPRUCE_CATALOG,
    tones: TONE_PRESETS,
    samples: SAMPLE_ACTIVITIES,
    freeWatermark: FREE_WATERMARK_TEXT,
  });
});
