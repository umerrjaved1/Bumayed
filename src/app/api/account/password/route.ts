import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSessionUser } from "@/lib/auth-session";
import { changeMyPassword } from "@/modules/account/service";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(1).max(128),
});

const STATUS: Record<string, number> = {
  UNAUTHORIZED: 401,
  WRONG_PASSWORD: 400,
  WEAK_PASSWORD: 400,
  SAME_PASSWORD: 400,
  NO_PASSWORD: 400,
  RATE_LIMITED: 429,
};

/** POST /api/account/password — change password (current password required). */
export async function POST(request: Request) {
  try {
    const user = await requireSessionUser();
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION" } },
        { status: 400 },
      );
    }
    await changeMyPassword(user.id, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const code = err instanceof Error ? err.message : "ERROR";
    return NextResponse.json(
      { error: { code } },
      { status: STATUS[code] ?? 500 },
    );
  }
}
