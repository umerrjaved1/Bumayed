import { env } from "@/lib/env";
import {
  PAYMENT_EVENT_TYPES,
  type ProviderEvent,
} from "../events";
import { signPayload, verifySignature } from "../signature";
import type { PaymentProvider } from "./types";

const SANDBOX_DEV_SECRET = "bumayed-sandbox-webhook-dev";

export function sandboxSecret(): string {
  if (env.PAYMENT_PROVIDER_WEBHOOK_SECRET) return env.PAYMENT_PROVIDER_WEBHOOK_SECRET;
  if (env.NODE_ENV !== "production") return SANDBOX_DEV_SECRET;
  throw new Error("WEBHOOK_SECRET_MISSING");
}

/** Build a signed sandbox event, exactly as a real provider would deliver it. */
export function buildSandboxEvent(input: {
  idempotencyKey: string;
  type: ProviderEvent["type"];
  providerEventId?: string;
  amountMinor?: number;
  currency?: string;
}) {
  const event: ProviderEvent = {
    providerEventId: input.providerEventId ?? `sandbox_${crypto.randomUUID()}`,
    type: input.type,
    idempotencyKey: input.idempotencyKey,
    providerRef: `sandbox_ref_${input.idempotencyKey.slice(0, 8)}`,
    amountMinor: input.amountMinor,
    currency: input.currency,
  };
  const body = JSON.stringify(event);
  return { body, signature: signPayload(sandboxSecret(), body), event };
}

/**
 * Stand-in provider for development and demos. It has no hosted page: the
 * checkout screen shows buttons that post a signed event to the same webhook
 * code path a real provider uses.
 */
export const sandboxProvider: PaymentProvider = {
  id: "sandbox",

  isConfigured() {
    return env.NODE_ENV !== "production" || env.ALLOW_SANDBOX_PAYMENTS;
  },

  async createCheckout() {
    throw new Error("NO_HOSTED_CHECKOUT");
  },

  parseWebhook(rawBody, headers) {
    const secret = sandboxSecret();
    if (!verifySignature(secret, rawBody, headers.get("x-bumayed-signature"))) {
      throw new Error("INVALID_SIGNATURE");
    }
    let parsed: ProviderEvent;
    try {
      parsed = JSON.parse(rawBody) as ProviderEvent;
    } catch {
      throw new Error("VALIDATION");
    }
    if (
      !parsed.providerEventId ||
      !parsed.idempotencyKey ||
      !PAYMENT_EVENT_TYPES.includes(parsed.type)
    ) {
      throw new Error("VALIDATION");
    }
    return parsed;
  },
};
