import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth-session";
import { adminErrorResponse } from "@/modules/admin/http";
import { getMyPayment } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

/** Status of one of the caller's own payments (the checkout page polls this after the return). */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;
    const payment = await getMyPayment(user, id);
    return NextResponse.json({ status: payment.status, paidAt: payment.paidAt });
  } catch (err) {
    return adminErrorResponse(err, "Failed to load payment");
  }
}
