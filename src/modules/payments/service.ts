import { invalidatePublicListings } from "@/modules/listings/invalidate";
import {
  PaymentPurpose,
  PaymentStatus,
  Prisma,
  PromotionStatus,
  PromotionType,
  Role,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import type { SessionUser } from "@/modules/listings/policies";
import { amountMatches, decideEntitlement, type ProviderEvent } from "./events";
import {
  BOOST_RANK,
  DAY_MS,
  boostStart,
  isBoostType,
  type BoostType,
} from "./boosts";
import { buildSandboxEvent, getProvider } from "./providers";

export { buildSandboxEvent };

/** A boost may be stacked (bought again to extend it) up to this far ahead. */
export const MAX_BOOST_AHEAD_DAYS = 90;
/** How long a started-but-unpaid payment can be resumed before a fresh one is made. */
const RESUME_WINDOW_MS = 25 * 60 * 1000;
/** Unpaid payments older than this are closed by the daily sweep. */
const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;

export function activeProvider(): string {
  return getProvider().id;
}

/** Sandbox payments are free promotions, so production needs an explicit opt-in. */
export function sandboxPaymentsAllowed(): boolean {
  return env.NODE_ENV !== "production" || env.ALLOW_SANDBOX_PAYMENTS;
}

/** Can a buyer start paying right now? False until a provider is set up. */
export function paymentsAvailable(): boolean {
  return getProvider().isConfigured();
}

function assertPaymentsAvailable() {
  if (!paymentsAvailable()) throw new Error("PAYMENTS_UNAVAILABLE");
}

function meta(payment: { metadata: Prisma.JsonValue }): Record<string, unknown> {
  return (payment.metadata ?? {}) as Record<string, unknown>;
}

// ─── Offers ──────────────────────────────────────────────────────────────────

/** Active boost prices, cheapest tier first. */
export async function listPromotionOffers() {
  const rows = await prisma.promotionPrice.findMany({ where: { isActive: true } });
  return rows.sort(
    (a, b) =>
      (BOOST_RANK[a.type as BoostType] ?? 0) - (BOOST_RANK[b.type as BoostType] ?? 0),
  );
}

export async function listActivePackages() {
  return prisma.package.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
}

async function activeSubscription(userId: string, now = new Date()) {
  return prisma.subscription.findFirst({
    where: { dealerId: userId, status: PromotionStatus.ACTIVE, endsAt: { gt: now } },
    include: { package: true },
    orderBy: { endsAt: "desc" },
  });
}

/** Featured slots a dealer still has in their current package (0 for everyone else). */
export async function featuredSlotsLeft(user: SessionUser): Promise<number> {
  if (user.role !== Role.DEALER) return 0;
  const sub = await activeSubscription(user.id);
  if (!sub) return 0;
  return Math.max(0, sub.package.featuredSlots - sub.featuredSlotsUsed);
}

/** Everything the "boost this ad" page needs, for one owned ad. */
export async function getBoostContext(user: SessionUser, listingId: string) {
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { id: true, sellerId: true, title: true, slug: true, status: true },
  });
  if (!listing || listing.sellerId !== user.id) throw new Error("NOT_FOUND");

  const now = new Date();
  const [offers, active, slotsLeft] = await Promise.all([
    listPromotionOffers(),
    prisma.featuredPromotion.findMany({
      where: { listingId, status: PromotionStatus.ACTIVE, endsAt: { gt: now } },
      orderBy: { endsAt: "desc" },
      select: { type: true, endsAt: true },
    }),
    featuredSlotsLeft(user),
  ]);
  return { listing, offers, active, slotsLeft, available: paymentsAvailable() };
}

// ─── Payment history ─────────────────────────────────────────────────────────

/** Plain-language line for a payment, e.g. "Featured boost, 7 days". */
async function describePayments(
  payments: Array<{ id: string; purpose: PaymentPurpose; metadata: Prisma.JsonValue }>,
) {
  const listingIds = new Set<string>();
  const packageIds = new Set<string>();
  for (const p of payments) {
    const m = meta(p);
    if (typeof m.listingId === "string") listingIds.add(m.listingId);
    if (typeof m.packageId === "string") packageIds.add(m.packageId);
  }
  const [listings, packages] = await Promise.all([
    listingIds.size
      ? prisma.listing.findMany({
          where: { id: { in: [...listingIds] } },
          select: { id: true, title: true, slug: true },
        })
      : [],
    packageIds.size
      ? prisma.package.findMany({
          where: { id: { in: [...packageIds] } },
          select: { id: true, name: true, nameAr: true, validityDays: true },
        })
      : [],
  ]);
  const byListing = new Map(listings.map((l) => [l.id, l]));
  const byPackage = new Map(packages.map((p) => [p.id, p]));

  return new Map(
    payments.map((p) => {
      const m = meta(p);
      const listing = typeof m.listingId === "string" ? byListing.get(m.listingId) : undefined;
      const pkg = typeof m.packageId === "string" ? byPackage.get(m.packageId) : undefined;
      return [
        p.id,
        {
          kind: p.purpose,
          boostType: isBoostType(m.promotionType) ? m.promotionType : null,
          durationDays:
            typeof m.durationDays === "number" ? m.durationDays : (pkg?.validityDays ?? null),
          listingId: listing?.id ?? null,
          listingTitle: listing?.title ?? null,
          listingSlug: listing?.slug ?? null,
          packageName: pkg?.name ?? null,
          packageNameAr: pkg?.nameAr ?? null,
        },
      ] as const;
    }),
  );
}

export type PaymentSummary = Awaited<ReturnType<typeof describePayments>> extends Map<
  string,
  infer V
>
  ? V
  : never;

export async function listMyPayments(user: SessionUser) {
  const items = await prisma.payment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      purpose: true,
      amountAed: true,
      currency: true,
      status: true,
      provider: true,
      metadata: true,
      createdAt: true,
      paidAt: true,
    },
  });
  const summaries = await describePayments(items);
  return items.map((p) => ({
    id: p.id,
    amountAed: p.amountAed,
    currency: p.currency,
    status: p.status,
    provider: p.provider,
    createdAt: p.createdAt,
    paidAt: p.paidAt,
    summary: summaries.get(p.id)!,
  }));
}

/** One of the user's own payments with its plain-language summary. */
export async function getMyPayment(user: SessionUser, paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.userId !== user.id) throw new Error("NOT_FOUND");
  const summary = (await describePayments([payment])).get(payment.id)!;
  return {
    id: payment.id,
    amountAed: payment.amountAed,
    currency: payment.currency,
    status: payment.status,
    provider: payment.provider,
    createdAt: payment.createdAt,
    paidAt: payment.paidAt,
    summary,
  };
}

export async function getOwnedPayment(user: SessionUser, paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.userId !== user.id) throw new Error("NOT_FOUND");
  return payment;
}

// ─── Starting a purchase ─────────────────────────────────────────────────────

/** A dealer's package slot makes a Featured boost free for 7 days (or the Featured duration). */
async function consumeFeaturedSlot(userId: string, listingId: string) {
  const price = await prisma.promotionPrice.findUnique({
    where: { type: PromotionType.FEATURED },
  });
  const days = price?.durationDays ?? 7;
  const now = new Date();

  const promotion = await prisma.$transaction(async (tx) => {
    // Re-read inside the transaction so two quick clicks cannot spend one slot twice.
    const sub = await tx.subscription.findFirst({
      where: { dealerId: userId, status: PromotionStatus.ACTIVE, endsAt: { gt: now } },
      include: { package: true },
      orderBy: { endsAt: "desc" },
    });
    if (!sub || sub.featuredSlotsUsed >= sub.package.featuredSlots) return null;

    const existing = await tx.featuredPromotion.findMany({
      where: {
        listingId,
        type: PromotionType.FEATURED,
        status: PromotionStatus.ACTIVE,
        endsAt: { gt: now },
      },
      select: { endsAt: true },
    });
    const startsAt = boostStart(existing.map((e) => e.endsAt), now);
    const claimed = await tx.subscription.updateMany({
      where: { id: sub.id, featuredSlotsUsed: sub.featuredSlotsUsed },
      data: { featuredSlotsUsed: { increment: 1 } },
    });
    if (claimed.count !== 1) return null;
    return tx.featuredPromotion.create({
      data: {
        listingId,
        type: PromotionType.FEATURED,
        status: PromotionStatus.ACTIVE,
        startsAt,
        endsAt: new Date(startsAt.getTime() + days * DAY_MS),
      },
    });
  });
  if (promotion) invalidatePublicListings();
  return promotion;
}

/** Reuse a payment the buyer started a moment ago instead of piling up duplicates. */
async function findResumablePayment(input: {
  userId: string;
  purpose: PaymentPurpose;
  match: Record<string, string>;
}) {
  const recent = await prisma.payment.findMany({
    where: {
      userId: input.userId,
      purpose: input.purpose,
      status: { in: [PaymentStatus.INITIATED, PaymentStatus.PENDING] },
      createdAt: { gt: new Date(Date.now() - RESUME_WINDOW_MS) },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  return recent.find((p) => {
    const m = meta(p);
    return Object.entries(input.match).every(([k, v]) => m[k] === v);
  });
}

export async function startPromotionCheckout(input: {
  user: SessionUser;
  listingId: string;
  type: PromotionType;
  /** Spend one of the dealer's package slots instead of paying (Featured only). */
  useSlot?: boolean;
}) {
  const listing = await prisma.listing.findUnique({ where: { id: input.listingId } });
  if (!listing || listing.sellerId !== input.user.id) throw new Error("FORBIDDEN");
  if (listing.status !== "ACTIVE") throw new Error("LISTING_NOT_ACTIVE");

  if (input.useSlot) {
    if (input.type !== PromotionType.FEATURED || input.user.role !== Role.DEALER) {
      throw new Error("FORBIDDEN");
    }
    const slotted = await consumeFeaturedSlot(input.user.id, listing.id);
    if (!slotted) throw new Error("NO_SLOT_LEFT");
    return { appliedWithSlot: true as const, promotionId: slotted.id };
  }

  const price = await prisma.promotionPrice.findUnique({ where: { type: input.type } });
  if (!price || !price.isActive) throw new Error("PRICE_UNAVAILABLE");

  // Buying again extends a running boost, but not without limit.
  const now = new Date();
  const running = await prisma.featuredPromotion.findMany({
    where: {
      listingId: listing.id,
      type: input.type,
      status: PromotionStatus.ACTIVE,
      endsAt: { gt: now },
    },
    select: { endsAt: true },
  });
  const endsAt = boostStart(running.map((r) => r.endsAt), now).getTime() + price.durationDays * DAY_MS;
  if (endsAt - now.getTime() > MAX_BOOST_AHEAD_DAYS * DAY_MS) {
    throw new Error("BOOST_LIMIT");
  }

  assertPaymentsAvailable();

  const resumable = await findResumablePayment({
    userId: input.user.id,
    purpose: PaymentPurpose.PROMOTION,
    match: { listingId: listing.id, promotionType: price.type },
  });
  // Price may have changed since; only resume when it still matches.
  if (resumable && resumable.amountAed === price.priceAed) {
    return {
      appliedWithSlot: false as const,
      paymentId: resumable.id,
      checkoutPath: `/checkout/${resumable.id}`,
    };
  }

  const payment = await prisma.payment.create({
    data: {
      userId: input.user.id,
      purpose: PaymentPurpose.PROMOTION,
      amountAed: price.priceAed,
      provider: activeProvider(),
      status: PaymentStatus.INITIATED,
      idempotencyKey: crypto.randomUUID(),
      metadata: {
        listingId: listing.id,
        promotionType: price.type,
        durationDays: price.durationDays,
      },
    },
  });

  return {
    appliedWithSlot: false as const,
    paymentId: payment.id,
    checkoutPath: `/checkout/${payment.id}`,
  };
}

export async function startPackageCheckout(input: {
  user: SessionUser;
  packageId: string;
}) {
  if (input.user.role !== Role.DEALER && input.user.role !== Role.SUPER_ADMIN) {
    throw new Error("FORBIDDEN");
  }
  const pkg = await prisma.package.findUnique({ where: { id: input.packageId } });
  if (!pkg || !pkg.isActive) throw new Error("PACKAGE_UNAVAILABLE");

  assertPaymentsAvailable();

  const resumable = await findResumablePayment({
    userId: input.user.id,
    purpose: PaymentPurpose.PACKAGE,
    match: { packageId: pkg.id },
  });
  if (resumable && resumable.amountAed === pkg.priceAed) {
    return { paymentId: resumable.id, checkoutPath: `/checkout/${resumable.id}` };
  }

  const payment = await prisma.payment.create({
    data: {
      userId: input.user.id,
      purpose: PaymentPurpose.PACKAGE,
      amountAed: pkg.priceAed,
      provider: activeProvider(),
      status: PaymentStatus.INITIATED,
      idempotencyKey: crypto.randomUUID(),
      metadata: { packageId: pkg.id },
    },
  });

  return { paymentId: payment.id, checkoutPath: `/checkout/${payment.id}` };
}

/**
 * Create (or resume) the provider's hosted payment page for one payment and
 * return where to send the buyer. The payment stays PENDING until the signed
 * webhook says it was paid; the return URL never grants anything.
 */
export async function startProviderCheckout(input: {
  user: SessionUser;
  paymentId: string;
  origin: string;
  locale: string;
}) {
  const payment = await getOwnedPayment(input.user, input.paymentId);
  if (
    payment.status !== PaymentStatus.INITIATED &&
    payment.status !== PaymentStatus.PENDING
  ) {
    throw new Error("PAYMENT_CLOSED");
  }
  assertPaymentsAvailable();

  const provider = getProvider();
  if (provider.id === "sandbox") return { sandbox: true as const };

  const data = meta(payment);
  const expiresAt = typeof data.sessionExpiresAt === "number" ? data.sessionExpiresAt : 0;
  if (payment.checkoutUrl && expiresAt > Date.now() + 60_000) {
    return { sandbox: false as const, url: payment.checkoutUrl };
  }

  // The "attempt" number keeps the provider from handing back an expired page.
  const attempt = typeof data.attempts === "number" ? data.attempts + 1 : 1;
  const summary = (await describePayments([payment])).get(payment.id)!;
  const description =
    payment.purpose === PaymentPurpose.PROMOTION
      ? `${boostLabel(summary.boostType)} boost - ${summary.durationDays ?? ""} days`
      : `Dealer package - ${summary.packageName ?? ""}`;

  const session = await provider.createCheckout({
    paymentId: payment.id,
    idempotencyKey: payment.idempotencyKey,
    attempt,
    amountAed: payment.amountAed,
    currency: payment.currency,
    description,
    origin: input.origin,
    locale: input.locale,
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: PaymentStatus.PENDING,
      provider: provider.id,
      providerRef: session.providerRef,
      checkoutUrl: session.url,
      metadata: {
        ...data,
        attempts: attempt,
        sessionExpiresAt: Date.now() + session.expiresInSeconds * 1000,
      },
    },
  });
  return { sandbox: false as const, url: session.url };
}

function boostLabel(type: string | null): string {
  switch (type) {
    case "PREMIUM":
      return "Premium";
    case "FEATURED":
      return "Featured";
    case "URGENT":
      return "Urgent";
    default:
      return "Ad";
  }
}

// ─── Webhooks ────────────────────────────────────────────────────────────────

type WebhookResult = {
  action: ReturnType<typeof decideEntitlement> | "amount_mismatch" | "unknown";
  paymentId?: string;
  userId?: string;
};

/**
 * Apply one verified provider event. Safe to receive twice: the event id is
 * stored once, and a payment can be granted only while it is still unpaid.
 */
async function applyProviderEvent(event: ProviderEvent): Promise<WebhookResult> {
  return prisma.$transaction(async (tx) => {
    const resolved = await tx.payment.findUnique({
      where: { idempotencyKey: event.idempotencyKey },
    });
    if (!resolved) return { action: "unknown" as const };

    const stored = await tx.transaction.findUnique({
      where: { providerEventId: event.providerEventId },
    });
    let action: WebhookResult["action"] = decideEntitlement({
      event,
      paymentStatus: resolved.status,
      eventAlreadyStored: !!stored,
    });

    if (action === "duplicate") {
      return { action, paymentId: resolved.id, userId: resolved.userId };
    }

    // Never grant for an amount different from what we asked for.
    if (
      action === "grant" &&
      !amountMatches(event, { amountAed: resolved.amountAed, currency: resolved.currency })
    ) {
      console.error("payment amount mismatch", resolved.id, event.amountMinor, event.currency);
      action = "amount_mismatch";
    }

    await tx.transaction.create({
      data: {
        paymentId: resolved.id,
        providerEventId: event.providerEventId,
        eventType: action === "amount_mismatch" ? `${event.type}.amount_mismatch` : event.type,
        payload: event as unknown as Prisma.InputJsonValue,
      },
    });

    const base = { paymentId: resolved.id, userId: resolved.userId };
    if (action === "grant") {
      await tx.payment.update({
        where: { id: resolved.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          paidAt: new Date(),
          providerRef: event.providerRef ?? resolved.providerRef,
        },
      });
      await grantEntitlement(tx, resolved);
    } else if (action === "mark_failed") {
      await tx.payment.update({
        where: { id: resolved.id },
        data: { status: PaymentStatus.FAILED },
      });
    } else if (action === "mark_cancelled") {
      await tx.payment.update({
        where: { id: resolved.id },
        data: { status: PaymentStatus.CANCELLED },
      });
    } else if (action === "revoke") {
      await tx.payment.update({
        where: { id: resolved.id },
        data: { status: PaymentStatus.REFUNDED },
      });
      await revokeEntitlement(tx, resolved.id);
    }
    return { action, ...base };
  });
}

/**
 * Entry point for every provider's webhook (and the sandbox). The provider
 * adapter verifies the signature; nothing is granted before that passes.
 */
export async function handleWebhook(rawBody: string, headers: Headers) {
  const event = getProvider().parseWebhook(rawBody, headers);
  if (!event) return { action: "ignore" as const };

  const result = await applyProviderEvent(event);
  if (result.action === "grant" || result.action === "revoke") {
    // A boost may have started or ended: refresh homepage rows.
    invalidatePublicListings();
  }
  if (
    result.userId &&
    result.paymentId &&
    (result.action === "grant" ||
      result.action === "mark_failed" ||
      result.action === "mark_cancelled" ||
      result.action === "revoke")
  ) {
    try {
      const { notifyPaymentResult } = await import("@/modules/notifications/events");
      const payment = await prisma.payment.findUnique({ where: { id: result.paymentId } });
      const summary = payment ? (await describePayments([payment])).get(payment.id) : null;
      await notifyPaymentResult({
        userId: result.userId,
        paymentId: result.paymentId,
        action: result.action,
        what: summary
          ? {
              kind: summary.kind,
              boostType: summary.boostType,
              packageName: summary.packageName,
              listingTitle: summary.listingTitle,
            }
          : undefined,
      });
    } catch (err) {
      console.error("payment notification", err);
    }
  }
  return result;
}

async function grantEntitlement(
  tx: Prisma.TransactionClient,
  payment: {
    id: string;
    userId: string;
    purpose: PaymentPurpose;
    metadata: Prisma.JsonValue;
  },
) {
  const data = meta(payment);
  if (payment.purpose === PaymentPurpose.PROMOTION) {
    const listingId = String(data.listingId ?? "");
    const type = data.promotionType as PromotionType;
    const days = Number(data.durationDays ?? 7);
    if (!listingId || !isBoostType(type)) throw new Error("VALIDATION");

    const listing = await tx.listing.findUnique({
      where: { id: listingId },
      select: { id: true },
    });
    if (!listing) {
      // Paid for an ad that no longer exists: keep the money visible for a refund.
      await tx.payment.update({
        where: { id: payment.id },
        data: { metadata: { ...data, needsRefund: true } },
      });
      console.error("boost paid for a missing listing", payment.id, listingId);
      return;
    }

    const now = new Date();
    const running = await tx.featuredPromotion.findMany({
      where: { listingId, type, status: PromotionStatus.ACTIVE, endsAt: { gt: now } },
      select: { endsAt: true },
    });
    const startsAt = boostStart(running.map((r) => r.endsAt), now);
    await tx.featuredPromotion.create({
      data: {
        listingId,
        type,
        status: PromotionStatus.ACTIVE,
        startsAt,
        endsAt: new Date(startsAt.getTime() + days * DAY_MS),
        paymentId: payment.id,
      },
    });
    return;
  }

  const packageId = String(data.packageId ?? "");
  const pkg = await tx.package.findUnique({ where: { id: packageId } });
  if (!pkg) throw new Error("PACKAGE_UNAVAILABLE");
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + pkg.validityDays * DAY_MS);
  await tx.subscription.create({
    data: {
      dealerId: payment.userId,
      packageId: pkg.id,
      startsAt,
      endsAt,
      status: PromotionStatus.ACTIVE,
      paymentId: payment.id,
    },
  });
}

async function revokeEntitlement(tx: Prisma.TransactionClient, paymentId: string) {
  await tx.featuredPromotion.updateMany({
    where: { paymentId, status: PromotionStatus.ACTIVE },
    data: { status: PromotionStatus.CANCELLED },
  });
  await tx.subscription.updateMany({
    where: { paymentId, status: PromotionStatus.ACTIVE },
    data: { status: PromotionStatus.CANCELLED },
  });
}

// ─── Housekeeping ────────────────────────────────────────────────────────────

/**
 * Daily sweep. Boosts already stop working the moment they end (every read
 * checks the end date); this marks them EXPIRED so the data stays honest, and
 * closes payments that were started but never paid.
 */
export async function sweepBoostsAndPayments(now = new Date()) {
  const [promotions, subscriptions, abandoned] = await Promise.all([
    prisma.featuredPromotion.updateMany({
      where: { status: PromotionStatus.ACTIVE, endsAt: { lte: now } },
      data: { status: PromotionStatus.EXPIRED },
    }),
    prisma.subscription.updateMany({
      where: { status: PromotionStatus.ACTIVE, endsAt: { lte: now } },
      data: { status: PromotionStatus.EXPIRED },
    }),
    prisma.payment.updateMany({
      where: {
        status: { in: [PaymentStatus.INITIATED, PaymentStatus.PENDING] },
        createdAt: { lt: new Date(now.getTime() - ABANDON_AFTER_MS) },
      },
      data: { status: PaymentStatus.CANCELLED },
    }),
  ]);
  if (promotions.count > 0) invalidatePublicListings();
  return {
    boostsExpired: promotions.count,
    packagesExpired: subscriptions.count,
    paymentsClosed: abandoned.count,
  };
}

// ─── Dealer listing quota ────────────────────────────────────────────────────

const QUOTA_PERIOD_MS = 30 * DAY_MS;

/** Start of the current 30-day quota period, counted from the package start. */
export function quotaPeriodStart(startsAt: Date, now: Date): Date {
  const elapsed = Math.max(0, now.getTime() - startsAt.getTime());
  const periods = Math.floor(elapsed / QUOTA_PERIOD_MS);
  return new Date(startsAt.getTime() + periods * QUOTA_PERIOD_MS);
}

/**
 * How many ads a dealer has used this period. Counted from the listings
 * themselves (ads created this period that were submitted at least once), so
 * drafts and failed saves do not count, the count resets each period, and
 * removing an ad does not give the slot back.
 */
export async function dealerQuotaUsage(dealerId: string, now = new Date()) {
  const sub = await activeSubscription(dealerId, now);
  if (!sub) return null;
  const periodStart = quotaPeriodStart(sub.startsAt, now);
  const used = await prisma.listing.count({
    where: {
      sellerId: dealerId,
      submittedAt: { not: null },
      createdAt: { gte: periodStart },
    },
  });
  return { quota: sub.package.monthlyListingQuota, used, periodStart };
}

/** Call before an ad is submitted for the first time. */
export async function assertListingQuota(user: SessionUser) {
  if (user.role !== Role.DEALER) return;
  const usage = await dealerQuotaUsage(user.id);
  if (!usage || usage.quota == null) return;
  if (usage.used >= usage.quota) throw new Error("QUOTA_EXCEEDED");
}
