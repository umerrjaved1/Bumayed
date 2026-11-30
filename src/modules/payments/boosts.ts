/**
 * Boost tiers and how they rank ads. Pure functions only (no database), so the
 * rules are unit tested and shared by search, the homepage and the UI.
 *
 * Posting an ad is always free. A boost is an optional paid upgrade that lasts
 * a fixed number of days. Prices and durations live in the database
 * (`PromotionPrice`); only the perks of each tier are defined here.
 */

export type BoostType = "PREMIUM" | "FEATURED" | "URGENT";

/** Best tier first. This is also the order the tiers are shown in. */
export const BOOST_TYPES: readonly BoostType[] = ["PREMIUM", "FEATURED", "URGENT"];

/** Higher ranks above lower. Ads with no active boost rank 0. */
export const BOOST_RANK: Record<BoostType, number> = {
  PREMIUM: 3,
  FEATURED: 2,
  URGENT: 1,
};

/** Perk keys, translated under `promote.perks.*`. Every perk listed is real behaviour. */
export type BoostPerk = "badge" | "search" | "home" | "top";

export const BOOST_PERKS: Record<BoostType, readonly BoostPerk[]> = {
  URGENT: ["badge", "search"],
  FEATURED: ["badge", "search", "home"],
  PREMIUM: ["badge", "search", "home", "top"],
};

export function isBoostType(value: unknown): value is BoostType {
  return typeof value === "string" && (BOOST_TYPES as readonly string[]).includes(value);
}

type PromotionLike = { type: string; status: string; endsAt: Date | string };

/** An ad's boost tier right now: the best active, unexpired boost it has. */
export function boostTier(promotions: PromotionLike[], now = new Date()): number {
  let best = 0;
  for (const p of promotions) {
    if (p.status !== "ACTIVE" || new Date(p.endsAt).getTime() <= now.getTime()) continue;
    if (isBoostType(p.type)) best = Math.max(best, BOOST_RANK[p.type]);
  }
  return best;
}

/** Order boosted ads: higher tier first, then newest first. Stable by id. */
export function rankBoosted<T extends { id: string; tier: number; createdAt: Date }>(
  rows: T[],
): T[] {
  return [...rows].sort(
    (a, b) =>
      b.tier - a.tier ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      a.id.localeCompare(b.id),
  );
}

/**
 * Boosted ads come first, regular ads after. Given how many boosted ads match,
 * work out which slice of each list one results page shows, so pages stay
 * stable and no ad appears twice.
 */
export function planBoostedPage(input: {
  boostedCount: number;
  page: number;
  pageSize: number;
}) {
  const offset = (Math.max(1, input.page) - 1) * input.pageSize;
  const boostedStart = Math.min(offset, input.boostedCount);
  const boostedEnd = Math.min(offset + input.pageSize, input.boostedCount);
  const regularTake = input.pageSize - (boostedEnd - boostedStart);
  const regularSkip = Math.max(0, offset - input.boostedCount);
  return { boostedStart, boostedEnd, regularSkip, regularTake };
}

/** Where a boost starts: now, or when the same boost on this ad ends (so buying again extends it). */
export function boostStart(
  existingEnds: Array<Date | string>,
  now = new Date(),
): Date {
  let start = now.getTime();
  for (const e of existingEnds) start = Math.max(start, new Date(e).getTime());
  return new Date(start);
}

export const DAY_MS = 24 * 60 * 60 * 1000;
