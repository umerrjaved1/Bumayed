import { describe, expect, it } from "vitest";
import { LISTING_RUN_MS, submissionFields } from "./submission";

describe("submission status from ad approval", () => {
  const now = new Date("2026-12-01T08:00:00.000Z");

  it("queues the ad when approval is on", () => {
    expect(submissionFields(true, now)).toEqual({
      status: "PENDING",
      submittedAt: now,
      approvedAt: null,
      expiresAt: null,
    });
  });

  it("publishes the ad for 60 days when approval is off", () => {
    const fields = submissionFields(false, now);
    expect(fields.status).toBe("ACTIVE");
    expect(fields.approvedAt).toEqual(now);
    expect(fields.expiresAt?.getTime()).toBe(now.getTime() + LISTING_RUN_MS);
  });
});
