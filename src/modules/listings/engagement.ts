import { prisma } from "@/lib/prisma";

export const ENGAGEMENT_EVENTS = ["view", "call", "whatsapp", "share"] as const;
export type EngagementEvent = (typeof ENGAGEMENT_EVENTS)[number];

const COLUMN: Record<
  EngagementEvent,
  "viewsCount" | "phoneClicks" | "whatsappClicks" | "shareClicks"
> = {
  view: "viewsCount",
  call: "phoneClicks",
  whatsapp: "whatsappClicks",
  share: "shareClicks",
};

/** Crawlers, link previews and uptime checks should not inflate seller stats. */
const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|telegram|discord|curl|wget|python|node-fetch|axios|headless|lighthouse|bumayed-smoke|bumayed-site-check/i;

export function isBotUserAgent(ua: string | null): boolean {
  return !ua || BOT_UA.test(ua);
}

/**
 * Counts one engagement on a live ad. The seller's own visits are ignored.
 * Returns false when nothing was counted.
 */
export async function recordEngagement(input: {
  listingId: string;
  event: EngagementEvent;
  viewerId?: string | null;
}): Promise<boolean> {
  const column = COLUMN[input.event];
  const res = await prisma.listing.updateMany({
    where: {
      id: input.listingId,
      status: "ACTIVE",
      ...(input.viewerId ? { sellerId: { not: input.viewerId } } : {}),
    },
    data: { [column]: { increment: 1 } },
  });
  return res.count === 1;
}

export type ListingStats = {
  views: number;
  calls: number;
  whatsapp: number;
  shares: number;
  saves: number;
};

export function statsFromRow(row: {
  viewsCount: number;
  phoneClicks: number;
  whatsappClicks: number;
  shareClicks: number;
  _count?: { favorites?: number };
}): ListingStats {
  return {
    views: row.viewsCount,
    calls: row.phoneClicks,
    whatsapp: row.whatsappClicks,
    shares: row.shareClicks,
    saves: row._count?.favorites ?? 0,
  };
}
