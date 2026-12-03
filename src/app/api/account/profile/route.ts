import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth-session";
import { updateMyProfile } from "@/modules/account/service";

export const dynamic = "force-dynamic";

const schema = z.object({
  displayName: z.string().max(60),
  whatsappNumber: z.string().max(20).nullable(),
  preferredLocale: z.enum(["en", "ar"]),
});

const STATUS: Record<string, number> = {
  UNAUTHORIZED: 401,
  INVALID_NAME: 400,
  INVALID_PHONE: 400,
};

/** PATCH /api/account/profile — the signed-in user's name, WhatsApp and language. */
export async function PATCH(request: Request) {
  try {
    const user = await requireSessionUser();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION" } },
        { status: 400 },
      );
    }
    const profile = await updateMyProfile(user.id, parsed.data);
    return NextResponse.json({ profile });
  } catch (err) {
    const code = err instanceof Error ? err.message : "ERROR";
    return NextResponse.json(
      { error: { code } },
      { status: STATUS[code] ?? 500 },
    );
  }
}
