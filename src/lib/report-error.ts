/**
 * Sends a client-side error to Sentry without bundling the SDK into every
 * page: it is imported only when a DSN is configured.
 */
export function reportClientError(error: unknown): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  void import("@sentry/nextjs")
    .then((Sentry) => Sentry.captureException(error))
    .catch(() => {});
}
