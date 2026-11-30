import type { ProviderEvent } from "../events";

export type CheckoutInput = {
  paymentId: string;
  /** Our own key for the payment. Providers echo it back so webhooks find the payment. */
  idempotencyKey: string;
  /** 1 for the first hosted page, higher when the buyer comes back after it expired. */
  attempt: number;
  amountAed: number;
  currency: string;
  /** What the buyer is paying for, shown on the provider's page. */
  description: string;
  /** Site origin with no trailing slash, e.g. https://bumayed.com */
  origin: string;
  locale: string;
};

export type CheckoutSession = {
  /** Hosted payment page to send the buyer to. */
  url: string;
  /** The provider's id for this attempt. */
  providerRef: string;
  /** Seconds until the hosted page stops working. */
  expiresInSeconds: number;
};

/**
 * One adapter per payment provider. Everything outside this folder talks to
 * this interface, so switching provider is a configuration change plus one
 * adapter, never a rewrite of the boost or package logic.
 */
export interface PaymentProvider {
  readonly id: string;
  /** False when keys are missing, so the UI can show "unavailable" instead of failing at checkout. */
  isConfigured(): boolean;
  /** Create the hosted payment page. Not used by the sandbox. */
  createCheckout(input: CheckoutInput): Promise<CheckoutSession>;
  /**
   * Verify a webhook and translate it into our event shape. Throws
   * `INVALID_SIGNATURE` if the signature is wrong. Returns null for provider
   * events we do not act on (they are acknowledged with 200 so the provider
   * does not keep retrying them).
   */
  parseWebhook(rawBody: string, headers: Headers): ProviderEvent | null;
}
