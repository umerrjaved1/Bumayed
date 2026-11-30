import { invalidatePublicListings } from "@/modules/listings/invalidate";
import {
  ListingStatus,
  NotificationType,
  PromotionStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { assertTransition } from "@/modules/listings/lifecycle";
import { notify } from "./service";

const SOON_MS = 3 * 24 * 60 * 60 * 1000;

export type ListingEventStatus =
  "PENDING" | "ACTIVE" | "REJECTED" | "REMOVED" | "EXPIRED" | "EXPIRY_SOON";

/**
 * Seller-facing wording for each ad status change, in both languages. Kept
 * pure (no I/O) so it can be unit-tested. `title` is the ad title.
 */
export function listingEventCopy(
  status: ListingEventStatus,
  title: string,
  reason?: string | null,
) {
  const raw = reason?.trim();
  // End the reason with a full stop so the sentence after it reads cleanly.
  const why = raw && !/[.!?؟。]$/.test(raw) ? `${raw}.` : raw;
  switch (status) {
    case "ACTIVE":
      return {
        titleEn: `Your ad is live: ${title}`,
        titleAr: `إعلانك منشور الآن: ${title}`,
        bodyEn: "Good news: your ad was approved and buyers can now see it.",
        bodyAr: "أخبار سارة: تمت الموافقة على إعلانك وأصبح ظاهراً للمشترين.",
      };
    case "REJECTED":
      return {
        titleEn: `Your ad was not approved: ${title}`,
        titleAr: `لم تتم الموافقة على إعلانك: ${title}`,
        bodyEn: `${why ? `Reason: ${why}` : "Our team could not approve this ad."} Edit it and resubmit it for review.`,
        bodyAr: `${why ? `السبب: ${why}` : "لم يتمكن فريقنا من الموافقة على هذا الإعلان."} عدّله وأعد إرساله للمراجعة.`,
      };
    case "REMOVED":
      return {
        titleEn: `Your ad was removed: ${title}`,
        titleAr: `تمت إزالة إعلانك: ${title}`,
        bodyEn: why
          ? `Our team removed this ad. Reason: ${why}`
          : "Our team removed this ad because it does not meet our listing rules.",
        bodyAr: why
          ? `أزال فريقنا هذا الإعلان. السبب: ${why}`
          : "أزال فريقنا هذا الإعلان لأنه لا يتوافق مع قواعد النشر.",
      };
    case "PENDING":
      return {
        titleEn: `Ad submitted for review: ${title}`,
        titleAr: `تم إرسال الإعلان للمراجعة: ${title}`,
        bodyEn: "We will let you know as soon as a moderator has reviewed it.",
        bodyAr: "سنخبرك فور مراجعته من قبل المشرف.",
      };
    case "EXPIRY_SOON":
      return {
        titleEn: `Your ad expires soon: ${title}`,
        titleAr: `إعلانك ينتهي قريباً: ${title}`,
        bodyEn: "Renew it from My listings to keep it visible to buyers.",
        bodyAr: "جدّده من صفحة إعلاناتي ليبقى ظاهراً للمشترين.",
      };
    case "EXPIRED":
      return {
        titleEn: `Your ad has expired: ${title}`,
        titleAr: `انتهت صلاحية إعلانك: ${title}`,
        bodyEn: "It is no longer shown to buyers. Renew it from My listings.",
        bodyAr: "لم يعد ظاهراً للمشترين. جدّده من صفحة إعلاناتي.",
      };
  }
}

/**
 * Where a listing notification should take the seller. The ad page shows
 * owners a preview (with a "rejected" / "pending" banner) even when it is not public.
 */
export function listingEventHref(
  status: ListingEventStatus,
  slug?: string | null,
  listingId?: string | null,
) {
  // A rejected ad goes straight to the editor, where the seller can fix it
  // and resubmit it for review.
  if (status === "REJECTED" && listingId)
    return `/dashboard/listings/${listingId}/edit`;
  if (status === "REMOVED" || !slug) return "/dashboard/listings";
  return `/listings/${slug}`;
}

export async function notifyListingEvent(input: {
  sellerId: string;
  listingId: string;
  slug?: string | null;
  title: string;
  status: ListingEventStatus;
  reason?: string | null;
  /**
   * When this cycle started (submittedAt, approvedAt, rejectedAt or expiresAt).
   * Part of the dedup key, so a second rejection or a renewal's expiry is
   * still sent while retries of the same event are not.
   */
  cycleAt?: Date | null;
}) {
  const map = {
    PENDING: NotificationType.LISTING_SUBMITTED,
    ACTIVE: NotificationType.LISTING_APPROVED,
    REJECTED: NotificationType.LISTING_REJECTED,
    // No separate enum value (that would need a schema change): a removal is
    // delivered with the "rejected" preferences and marked by data.status.
    REMOVED: NotificationType.LISTING_REJECTED,
    EXPIRED: NotificationType.LISTING_EXPIRED,
    EXPIRY_SOON: NotificationType.LISTING_EXPIRY_SOON,
  } as const;
  const type = map[input.status];
  const href = listingEventHref(input.status, input.slug, input.listingId);
  return notify({
    userId: input.sellerId,
    type,
    dedupKey: `${type}:${input.listingId}:${input.status === "EXPIRY_SOON" ? "soon" : input.status}:${input.cycleAt?.toISOString() ?? "-"}`,
    copy: listingEventCopy(input.status, input.title, input.reason),
    data: {
      listingId: input.listingId,
      status: input.status,
      href,
      ...(input.slug ? { slug: input.slug } : {}),
    },
  });
}
const BOOST_NAMES = {
  PREMIUM: { en: "Premium", ar: "بريميوم" },
  FEATURED: { en: "Featured", ar: "مميز" },
  URGENT: { en: "Urgent", ar: "عاجل" },
} as const;

export type PaymentCopyAction =
  "grant" | "mark_failed" | "mark_cancelled" | "revoke";

type PaymentWhat = {
  kind: "PROMOTION" | "PACKAGE";
  boostType?: string | null;
  packageName?: string | null;
  listingTitle?: string | null;
};

/** Seller-facing wording for a payment result, in both languages. Pure, so it is unit-tested. */
export function paymentResultCopy(action: PaymentCopyAction, what?: PaymentWhat) {
  const boost = what?.boostType
    ? BOOST_NAMES[what.boostType as keyof typeof BOOST_NAMES]
    : undefined;
  const itemEn =
    what?.kind === "PACKAGE"
      ? `the ${what.packageName ?? "dealer"} package`
      : `the ${boost?.en ?? "boost"} boost${what?.listingTitle ? ` for "${what.listingTitle}"` : ""}`;
  const itemAr =
    what?.kind === "PACKAGE"
      ? `باقة ${what.packageName ?? "المعرض"}`
      : `ترويج ${boost?.ar ?? ""}${what?.listingTitle ? ` لإعلان "${what.listingTitle}"` : ""}`.trim();
  switch (action) {
    case "grant":
      return {
        titleEn: "Payment received",
        titleAr: "تم استلام الدفعة",
        bodyEn: `Thank you. ${cap(itemEn)} is now active.`,
        bodyAr: `شكراً لك. ${itemAr} مفعّل الآن.`,
      };
    case "mark_failed":
      return {
        titleEn: "Payment failed",
        titleAr: "فشلت عملية الدفع",
        bodyEn: `Your payment for ${itemEn} did not go through. You have not been charged. You can try again from your ad.`,
        bodyAr: `لم تكتمل عملية الدفع عن ${itemAr}. لم يتم خصم أي مبلغ. يمكنك المحاولة مرة أخرى من إعلانك.`,
      };
    case "mark_cancelled":
      return {
        titleEn: "Payment cancelled",
        titleAr: "تم إلغاء الدفعة",
        bodyEn: `Your payment for ${itemEn} was cancelled. You have not been charged.`,
        bodyAr: `تم إلغاء الدفعة عن ${itemAr}. لم يتم خصم أي مبلغ.`,
      };
    case "revoke":
      return {
        titleEn: "Payment refunded",
        titleAr: "تم استرداد المبلغ",
        bodyEn: `Your payment for ${itemEn} was refunded and it has been removed.`,
        bodyAr: `تم استرداد مبلغ ${itemAr} وتمت إزالته.`,
      };
  }
}

function cap(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export async function notifyPaymentResult(input: {
  userId: string;
  paymentId: string;
  action: PaymentCopyAction;
  what?: PaymentWhat;
}) {
  return notify({
    userId: input.userId,
    type: NotificationType.PAYMENT_RESULT,
    dedupKey: `PAYMENT_RESULT:${input.paymentId}:${input.action}`,
    copy: paymentResultCopy(input.action, input.what),
    data: {
      paymentId: input.paymentId,
      action: input.action,
      href: "/dashboard/payments",
    },
  });
}

/** Expiry warnings, expired listings, and package expiry. Safe to run repeatedly. */
export async function sweepExpiryNotifications(now = new Date()) {
  const backfilled = await backfillMissingExpiry(now);
  const soon = new Date(now.getTime() + SOON_MS);
  const expiring = await prisma.listing.findMany({
    where: {
      status: ListingStatus.ACTIVE,
      expiresAt: { gt: now, lte: soon },
    },
    select: {
      id: true,
      slug: true,
      sellerId: true,
      title: true,
      expiresAt: true,
    },
    take: 100,
  });
  for (const row of expiring) {
    await notifyListingEvent({
      sellerId: row.sellerId,
      listingId: row.id,
      slug: row.slug,
      title: row.title,
      status: "EXPIRY_SOON",
      cycleAt: row.expiresAt,
    });
  }

  const expired = await prisma.listing.findMany({
    where: { status: ListingStatus.ACTIVE, expiresAt: { lte: now } },
    select: {
      id: true,
      slug: true,
      sellerId: true,
      title: true,
      status: true,
      expiresAt: true,
    },
    take: 100,
  });
  for (const row of expired) {
    if (!assertCanExpire(row.status)) continue;
    await prisma.listing.update({
      where: { id: row.id },
      data: { status: ListingStatus.EXPIRED },
    });
    invalidatePublicListings();
    await notifyListingEvent({
      sellerId: row.sellerId,
      listingId: row.id,
      slug: row.slug,
      title: row.title,
      status: "EXPIRED",
      cycleAt: row.expiresAt,
    });
  }

  const packages = await prisma.subscription.findMany({
    where: {
      status: PromotionStatus.ACTIVE,
      endsAt: { gt: now, lte: soon },
    },
    select: { id: true, dealerId: true, endsAt: true },
    take: 100,
  });
  for (const sub of packages) {
    await notify({
      userId: sub.dealerId,
      type: NotificationType.PACKAGE_EXPIRY,
      dedupKey: `PACKAGE_EXPIRY:${sub.id}`,
      copy: {
        titleEn: "Dealer package ending soon",
        titleAr: "باقة المعرض تنتهي قريباً",
        bodyEn: `Your package ends on ${sub.endsAt.toISOString().slice(0, 10)}.`,
        bodyAr: `تنتهي باقتك في ${sub.endsAt.toISOString().slice(0, 10)}.`,
      },
    });
  }

  return {
    backfilled,
    expiring: expiring.length,
    expired: expired.length,
    packages: packages.length,
  };
}

function assertCanExpire(status: ListingStatus) {
  try {
    assertTransition(status, ListingStatus.EXPIRED, "system");
    return true;
  } catch {
    return false;
  }
}

const RUN_MS = 60 * 24 * 60 * 60 * 1000;
const GRACE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Ads approved before approval set an expiry date have none, so they never
 * expired. Give each one 60 days from approval, but at least 7 days from now
 * so the seller still gets the 3-day warning before it ends.
 */
async function backfillMissingExpiry(now: Date): Promise<number> {
  const rows = await prisma.listing.findMany({
    where: { status: ListingStatus.ACTIVE, expiresAt: null },
    select: { id: true, approvedAt: true, createdAt: true },
    take: 500,
  });
  for (const row of rows) {
    const from = (row.approvedAt ?? row.createdAt).getTime();
    const expiresAt = new Date(
      Math.max(from + RUN_MS, now.getTime() + GRACE_MS),
    );
    await prisma.listing.update({ where: { id: row.id }, data: { expiresAt } });
  }
  return rows.length;
}
