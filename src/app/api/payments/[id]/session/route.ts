import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth-session";
import { env } from "@/lib/env";
import { isArabic } from "@/lib/locale";
import { adminErrorResponse } from "@/modules/admin/http";
import { startProviderCheckout } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

function origin(request: Request): string {
  // Return links must point at our own site. Prefer the configured URL.
  if (env.AUTH_URL) return new URL(env.AUTH_URL).origin;
  return new URL(request.url).origin;
}

/** Create (or resume) the provider's hosted payment page and return where to send the buyer. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const locale = isArabic(body?.locale) ? "ar" : "en";
    const result = await startProviderCheckout({
      user,
      paymentId: id,
      origin: origin(request),
      locale,
    });
    return NextResponse.json(result);
  } catch (err) {
    return adminErrorResponse(err, "Failed to start payment");
  }
}
