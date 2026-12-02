import * as Sentry from "@sentry/nextjs";

/**
 * Browser error monitoring. Starts only when NEXT_PUBLIC_SENTRY_DSN is set
 * (the same DSN as SENTRY_DSN; a DSN is safe to expose).
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0.1,
  });
}
