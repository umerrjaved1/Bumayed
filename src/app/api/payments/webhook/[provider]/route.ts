import { NextResponse } from "next/server";
import { adminErrorResponse } from "@/modules/admin/http";
import { activeProvider, handleWebhook } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

/**
 * Entitlements are granted only here, after the provider adapter has verified
 * the signature. The browser return URL never activates a boost or package.
 * Events we do not act on still get 200, so the provider stops retrying them.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  try {
    const { provider } = await context.params;
    if (provider !== activeProvider()) {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Unknown provider" } },
        { status: 403 },
      );
    }
    const raw = await request.text();
    const result = await handleWebhook(raw, request.headers);
    return NextResponse.json(result);
  } catch (err) {
    return adminErrorResponse(err, "Webhook failed");
  }
}
