import { NextResponse } from "next/server";
import { isAdApprovalRequired } from "@/lib/remote-config-server";

export const dynamic = "force-dynamic";

/** Whether posting an ad waits for a moderator. Driven by Remote Config. */
export async function GET() {
  const required = await isAdApprovalRequired();
  return NextResponse.json({ required });
}
