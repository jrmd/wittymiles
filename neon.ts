import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    api: {
      name: "WittyMiles API",
      source: "./apps/api/src/index.ts",
      env: {
        APP_URL: { value: process.env.APP_URL, required: true },
        SESSION_SECRET: { value: process.env.SESSION_SECRET, required: true },
        ATHLETE_HASH_SECRET: {
          value: process.env.ATHLETE_HASH_SECRET,
          required: false,
          onUndefined: "skip",
        },
        STRAVA_CLIENT_ID: {
          value: process.env.STRAVA_CLIENT_ID,
          required: true,
        },
        STRAVA_CLIENT_SECRET: {
          value: process.env.STRAVA_CLIENT_SECRET,
          required: true,
        },
        STRAVA_REDIRECT_URI: {
          value: process.env.STRAVA_REDIRECT_URI,
          required: true,
        },
        STRAVA_WEBHOOK_VERIFY_TOKEN: {
          value: process.env.STRAVA_WEBHOOK_VERIFY_TOKEN,
          required: true,
        },
        STRAVA_WEBHOOK_SUBSCRIPTION_ID: {
          value: process.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID,
          required: false,
          onUndefined: "skip",
        },
        STRAVA_WEBHOOK_SECRET: {
          value: process.env.STRAVA_WEBHOOK_SECRET,
          required: false,
          onUndefined: "skip",
        },
        CORS_ALLOWED_ORIGINS: {
          value: process.env.CORS_ALLOWED_ORIGINS,
          required: false,
          onUndefined: "skip",
        },
        STRAVA_WRITE_ENABLED: {
          value: process.env.STRAVA_WRITE_ENABLED,
          required: true,
        },
        STRIPE_SECRET_KEY: {
          value: process.env.STRIPE_SECRET_KEY,
          required: true,
        },
        STRIPE_PRICE_ID: {
          value: process.env.STRIPE_PRICE_ID,
          required: true,
        },
        STRIPE_WEBHOOK_SECRET: {
          value: process.env.STRIPE_WEBHOOK_SECRET,
          required: true,
        },
        STRIPE_SUCCESS_URL: {
          value: process.env.STRIPE_SUCCESS_URL,
          required: false,
          onUndefined: "skip",
        },
        STRIPE_CANCEL_URL: {
          value: process.env.STRIPE_CANCEL_URL,
          required: false,
          onUndefined: "skip",
        },
      },
    },
  },
});
