import { env } from "@/lib/env";
import { sandboxProvider } from "./sandbox";
import { stripeProvider } from "./stripe";
import type { PaymentProvider } from "./types";

export type { PaymentProvider, CheckoutInput, CheckoutSession } from "./types";
export { buildSandboxEvent } from "./sandbox";

/**
 * The provider selected by `PAYMENT_PROVIDER`. Telr and Network International
 * are accepted by the environment schema but have no adapter yet; they report
 * as not configured, so the site shows "payments unavailable" rather than
 * failing at checkout. Add an adapter here to support one.
 */
export function getProvider(): PaymentProvider {
  switch (env.PAYMENT_PROVIDER) {
    case "stripe":
      return stripeProvider;
    case "sandbox":
      return sandboxProvider;
    default:
      return {
        id: env.PAYMENT_PROVIDER,
        isConfigured: () => false,
        createCheckout: async () => {
          throw new Error("PAYMENTS_UNAVAILABLE");
        },
        parseWebhook: () => {
          throw new Error("PAYMENTS_UNAVAILABLE");
        },
      };
  }
}
