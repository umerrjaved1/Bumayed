import * as Sentry from "@sentry/nextjs";

/**
 * Server-side error monitoring. Sentry only starts when SENTRY_DSN is set,
 * so local dev and preview builds without a DSN send nothing.
 */
export function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0.1,
  });
}

export const onRequestError = Sentry.captureRequestError;
