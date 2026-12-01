/** How long a live ad stays public. Same window a moderator approval starts. */
export const LISTING_RUN_MS = 60 * 24 * 60 * 60 * 1000;

/**
 * Where a submitted ad lands. Approval on keeps it in the moderator queue.
 * Approval off publishes it for the normal 60-day run.
 */
export function submissionFields(approvalRequired: boolean, now: Date) {
  if (approvalRequired) {
    return {
      status: "PENDING" as const,
      submittedAt: now,
      approvedAt: null as Date | null,
      expiresAt: null as Date | null,
    };
  }
  return {
    status: "ACTIVE" as const,
    submittedAt: now,
    approvedAt: now,
    expiresAt: new Date(now.getTime() + LISTING_RUN_MS),
  };
}
