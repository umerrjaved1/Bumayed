import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { isArabic } from "@/lib/locale";
import type { ProviderEvent } from "../events";
import type { CheckoutInput, CheckoutSession, PaymentProvider } from "./types";

/**
 * Stripe Checkout (hosted page). Talks to Stripe's REST API with `fetch`, so
 * there is no SDK to install. To switch it on, set in the environment:
 *
 *   PAYMENT_PROVIDER=stripe
 *   PAYMENT_PROVIDER_API_KEY=sk_live_...        (secret key)
 *   PAYMENT_PROVIDER_WEBHOOK_SECRET=whsec_...   (from the webhook endpoint)
 *   AUTH_URL=https://your-domain                (used for return links)
 *
 * and in the Stripe dashboard add a webhook endpoint
 *   https://your-domain/api/payments/webhook/stripe
 * listening to: checkout.session.completed, checkout.session.async_payment_succeeded,
 * checkout.session.async_payment_failed, checkout.session.expired, charge.refunded.
 *
 * Card data never touches this server: the buyer pays on Stripe's page.
 */

const API = "https://api.stripe.com/v1";
/** Stripe requires 30 minutes to 24 hours. */
const SESSION_TTL_SECONDS = 30 * 60;
const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

/** Metadata key we put on the session and payment so webhooks can find our payment. */
const KEY = "paymentKey";

export function verifyStripeSignature(
  secret: string,
  rawBody: string,
  header: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!secret || !header) return false;
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [k, v] = part.split("=", 2);
    if (k === "t") timestamp = v ?? "";
    if (k === "v1" && v) signatures.push(v);
  }
  const t = Number(timestamp);
  if (!Number.isFinite(t) || t <= 0 || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - t) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = Buffer.from(
    createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"),
  );
  return signatures.some((sig) => {
    const got = Buffer.from(sig);
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

type StripeObject = Record<string, unknown>;

function str(v: unknown): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}

/** Translate a verified Stripe event. Returns null for events we do not act on. */
export function mapStripeEvent(event: {
  id?: unknown;
  type?: unknown;
  data?: { object?: StripeObject };
}): ProviderEvent | null {
  const id = str(event.id);
  const type = str(event.type);
  const obj = event.data?.object;
  if (!id || !type || !obj) return null;

  const metadata = (obj.metadata ?? {}) as Record<string, unknown>;
  const key = str(metadata[KEY]);
  if (!key) return null; // not one of our payments

  switch (type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      // A delayed method (bank debit) completes the session while still
      // unpaid; the money arrives later via async_payment_succeeded.
      if (obj.payment_status !== "paid") return null;
      return {
        providerEventId: id,
        type: "payment.succeeded",
        idempotencyKey: key,
        providerRef: str(obj.id),
        amountMinor:
          typeof obj.amount_total === "number" ? obj.amount_total : undefined,
        currency: str(obj.currency),
      };
    case "checkout.session.async_payment_failed":
      return {
        providerEventId: id,
        type: "payment.failed",
        idempotencyKey: key,
        providerRef: str(obj.id),
      };
    case "checkout.session.expired":
      return {
        providerEventId: id,
        type: "payment.cancelled",
        idempotencyKey: key,
        providerRef: str(obj.id),
      };
    case "charge.refunded":
      // Only a full refund takes the boost away; partial refunds are handled by hand.
      if (obj.refunded !== true) return null;
      return {
        providerEventId: id,
        type: "payment.refunded",
        idempotencyKey: key,
      };
    default:
      return null;
  }
}

function form(params: Record<string, string>): URLSearchParams {
  return new URLSearchParams(params);
}

export const stripeProvider: PaymentProvider = {
  id: "stripe",

  isConfigured() {
    return !!env.PAYMENT_PROVIDER_API_KEY && !!env.PAYMENT_PROVIDER_WEBHOOK_SECRET;
  },

  async createCheckout(input: CheckoutInput): Promise<CheckoutSession> {
    const apiKey = env.PAYMENT_PROVIDER_API_KEY;
    if (!apiKey) throw new Error("PAYMENTS_UNAVAILABLE");

    const back = `${input.origin}/${input.locale}/checkout/${input.paymentId}`;
    const body = form({
      mode: "payment",
      client_reference_id: input.paymentId,
      success_url: `${back}?return=1`,
      cancel_url: `${back}?cancelled=1`,
      expires_at: String(Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS),
      locale: isArabic(input.locale) ? "ar" : "en",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": input.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(input.amountAed * 100),
      "line_items[0][price_data][product_data][name]": input.description,
      [`metadata[${KEY}]`]: input.idempotencyKey,
      [`payment_intent_data[metadata][${KEY}]`]: input.idempotencyKey,
    });

    const res = await fetch(`${API}/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        // Same payment => same session, even if the request is retried.
        "Idempotency-Key": `checkout-${input.idempotencyKey}-${input.attempt}`,
      },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as StripeObject & {
      error?: { message?: string };
    };
    if (!res.ok || !str(data.url) || !str(data.id)) {
      console.error("stripe createCheckout failed", res.status, data.error?.message);
      throw new Error("PROVIDER_ERROR");
    }
    return {
      url: String(data.url),
      providerRef: String(data.id),
      expiresInSeconds: SESSION_TTL_SECONDS,
    };
  },

  parseWebhook(rawBody, headers) {
    const secret = env.PAYMENT_PROVIDER_WEBHOOK_SECRET;
    if (!secret) throw new Error("WEBHOOK_SECRET_MISSING");
    if (!verifyStripeSignature(secret, rawBody, headers.get("stripe-signature"))) {
      throw new Error("INVALID_SIGNATURE");
    }
    let parsed: Parameters<typeof mapStripeEvent>[0];
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new Error("VALIDATION");
    }
    return mapStripeEvent(parsed);
  },
};
