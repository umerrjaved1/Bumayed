import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  isStrongPassword,
  verifyPassword,
} from "@/modules/auth/password";
import { isValidPhone, normalizePhoneInput } from "@/modules/auth/phone";
import { consumeRateLimit } from "@/modules/auth/rate-limit";

export type MyProfile = {
  email: string | null;
  phone: string | null;
  role: string;
  memberSince: string;
  displayName: string;
  whatsappNumber: string | null;
  preferredLocale: "en" | "ar";
  hasPassword: boolean;
};

export async function getMyProfile(userId: string): Promise<MyProfile> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      phone: true,
      role: true,
      createdAt: true,
      passwordHash: true,
      profile: {
        select: {
          displayName: true,
          whatsappNumber: true,
          preferredLocale: true,
        },
      },
    },
  });
  if (!user) throw new Error("NOT_FOUND");
  return {
    email: user.email,
    phone: user.phone,
    role: user.role,
    memberSince: user.createdAt.toISOString(),
    displayName: user.profile?.displayName ?? "",
    whatsappNumber: user.profile?.whatsappNumber ?? null,
    preferredLocale: user.profile?.preferredLocale === "ar" ? "ar" : "en",
    hasPassword: !!user.passwordHash,
  };
}

/** Name, WhatsApp number and language. Email and login phone are not editable here. */
export async function updateMyProfile(
  userId: string,
  input: {
    displayName: string;
    whatsappNumber: string | null;
    preferredLocale: "en" | "ar";
  },
) {
  const displayName = input.displayName.trim();
  if (displayName.length < 2 || displayName.length > 60)
    throw new Error("INVALID_NAME");

  let whatsapp: string | null = null;
  if (input.whatsappNumber && input.whatsappNumber.trim()) {
    whatsapp = normalizePhoneInput(input.whatsappNumber.trim());
    if (!isValidPhone(whatsapp)) throw new Error("INVALID_PHONE");
  }

  await prisma.userProfile.upsert({
    where: { userId },
    update: {
      displayName,
      whatsappNumber: whatsapp,
      preferredLocale: input.preferredLocale,
    },
    create: {
      userId,
      displayName,
      whatsappNumber: whatsapp,
      preferredLocale: input.preferredLocale,
    },
  });
  return getMyProfile(userId);
}

/** Changes the password after checking the current one (rate-limited). */
export async function changeMyPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string },
) {
  const rl = await consumeRateLimit({
    bucket: `pwchange:${userId}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.ok) throw new Error("RATE_LIMITED");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user?.passwordHash) throw new Error("NO_PASSWORD");
  if (!(await verifyPassword(input.currentPassword, user.passwordHash)))
    throw new Error("WRONG_PASSWORD");
  if (!isStrongPassword(input.newPassword)) throw new Error("WEAK_PASSWORD");
  if (input.newPassword === input.currentPassword)
    throw new Error("SAME_PASSWORD");

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(input.newPassword) },
  });
}
