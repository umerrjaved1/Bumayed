import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { mapStripeEvent, verifyStripeSignature } from "./stripe";

const SECRET = "whsec_test";
const NOW = 1_800_000_000;

function sign(body: string, t = NOW, secret = SECRET) {
  const sig = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${sig}`;
}

describe("verifyStripeSignature", () => {
  const body = '{"id":"evt_1"}';

  it("accepts a correctly signed, fresh payload", () => {
    expect(verifyStripeSignature(SECRET, body, sign(body), NOW)).toBe(true);
  });

  it("rejects a tampered body", () => {
    expect(verifyStripeSignature(SECRET, body + " ", sign(body), NOW)).toBe(false);
  });

  it("rejects the wrong secret", () => {
    expect(verifyStripeSignature(SECRET, body, sign(body, NOW, "other"), NOW)).toBe(false);
  });

  it("rejects an old timestamp (replay)", () => {
    expect(verifyStripeSignature(SECRET, body, sign(body, NOW - 3600), NOW)).toBe(false);
  });

  it("rejects missing or malformed headers", () => {
    expect(verifyStripeSignature(SECRET, body, null, NOW)).toBe(false);
    expect(verifyStripeSignature(SECRET, body, "garbage", NOW)).toBe(false);
    expect(verifyStripeSignature("", body, sign(body), NOW)).toBe(false);
  });

  it("accepts when any of several v1 signatures matches", () => {
    const good = sign(body).split(",v1=")[1];
    expect(verifyStripeSignature(SECRET, body, `t=${NOW},v1=deadbeef,v1=${good}`, NOW)).toBe(true);
  });
});

describe("mapStripeEvent", () => {
  const session = (over: Record<string, unknown> = {}) => ({
    id: "evt_1",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_1",
        payment_status: "paid",
        amount_total: 9900,
        currency: "aed",
        metadata: { paymentKey: "key-1" },
        ...over,
      },
    },
  });

  it("maps a paid checkout to a succeeded payment with the amount", () => {
    expect(mapStripeEvent(session())).toEqual({
      providerEventId: "evt_1",
      type: "payment.succeeded",
      idempotencyKey: "key-1",
      providerRef: "cs_1",
      amountMinor: 9900,
      currency: "aed",
    });
  });

  it("does not grant while an async payment is still unpaid", () => {
    expect(mapStripeEvent(session({ payment_status: "unpaid" }))).toBeNull();
  });

  it("maps async success, async failure and expiry", () => {
    expect(
      mapStripeEvent({ ...session(), type: "checkout.session.async_payment_succeeded" })?.type,
    ).toBe("payment.succeeded");
    expect(
      mapStripeEvent({ ...session(), type: "checkout.session.async_payment_failed" })?.type,
    ).toBe("payment.failed");
    expect(mapStripeEvent({ ...session(), type: "checkout.session.expired" })?.type).toBe(
      "payment.cancelled",
    );
  });

  it("maps only a full refund", () => {
    const charge = (refunded: boolean) => ({
      id: "evt_2",
      type: "charge.refunded",
      data: { object: { refunded, metadata: { paymentKey: "key-1" } } },
    });
    expect(mapStripeEvent(charge(true))?.type).toBe("payment.refunded");
    expect(mapStripeEvent(charge(false))).toBeNull();
  });

  it("ignores events that are not ours or not handled", () => {
    expect(mapStripeEvent(session({ metadata: {} }))).toBeNull();
    expect(mapStripeEvent({ ...session(), type: "customer.created" })).toBeNull();
    expect(mapStripeEvent({})).toBeNull();
  });
});
