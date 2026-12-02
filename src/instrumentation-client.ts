import { whenIdle } from "@/components/analytics/when-idle";

/**
 * Browser error monitoring. The Sentry SDK is large, so it is downloaded only
 * when NEXT_PUBLIC_SENTRY_DSN is set, and only once the page is idle.
 * (The DSN is the same as SENTRY_DSN; a DSN is safe to expose.)
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  whenIdle(async () => {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
      tracesSampleRate: 0.1,
    });
  });
}
