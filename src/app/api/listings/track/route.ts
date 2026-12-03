import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  ENGAGEMENT_EVENTS,
  isBotUserAgent,
  recordEngagement,
} from "@/modules/listings/engagement";

export const dynamic = "force-dynamic";

const schema = z.object({
  listingId: z.string().uuid(),
  event: z.enum(ENGAGEMENT_EVENTS),
});

/**
 * POST /api/listings/track — counts a view or a Call / WhatsApp / Share tap.
 * Sent with navigator.sendBeacon, so it always answers 204 and never blocks
 * the visitor. Bots and the ad's own seller are not counted.
 */
export async function POST(request: Request) {
  try {
    if (isBotUserAgent(request.headers.get("user-agent"))) {
      return new NextResponse(null, { status: 204 });
    }
    const text = await request.text();
    const parsed = schema.safeParse(JSON.parse(text || "{}"));
    if (!parsed.success) {
      return new NextResponse(null, { status: 204 });
    }
    const session = await auth().catch(() => null);
    await recordEngagement({
      listingId: parsed.data.listingId,
      event: parsed.data.event,
      viewerId: session?.user?.id ?? null,
    });
  } catch {
    /* tracking must never break the page */
  }
  return new NextResponse(null, { status: 204 });
}
