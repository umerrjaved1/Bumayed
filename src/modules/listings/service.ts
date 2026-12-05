import { ListingStatus } from "@/generated/prisma/client";
import { assertTransition, type LifecycleActor } from "./lifecycle";
import { toPublicDto } from "./mappers";
import { LISTING_RUN_MS } from "./submission";
import {
  assertCanManageListing,
  canManageListing,
  isModerator,
  type SessionUser,
} from "./policies";
import * as repo from "./repository";
import type {
  ListingPublicDto,
  ListingQuery,
  VehicleCategoryCode,
} from "./types";
import { ALL_CATEGORY_CODES, PAGE_SIZE } from "./types";

export { PAGE_SIZE };

export async function searchPublicListings(q: ListingQuery) {
  const { rows, total, page, totalPages } = await repo.searchListings(q);
  return {
    items: rows.map(toPublicDto),
    total,
    page,
    totalPages,
    pageSize: PAGE_SIZE,
  };
}

export async function getPublicListingBySlug(
  slug: string,
): Promise<ListingPublicDto | null> {
  const row = await repo.findActiveBySlug(slug);
  return row ? toPublicDto(row) : null;
}

/** Active ads are public. The owner and moderators can also open ads that are not live yet. */
export async function getVisibleListingBySlug(
  slug: string,
  user: SessionUser | null,
): Promise<{
  listing: ListingPublicDto;
  status: ListingStatus;
  preview: boolean;
  /** The viewer is the seller (they may edit a draft or rejected ad). */
  isOwner: boolean;
  /** Only filled for the owner or staff, never for the public. */
  rejectionReason: string | null;
} | null> {
  const row = await repo.findBySlug(slug);
  if (!row || row.status === ListingStatus.REMOVED) return null;
  // Sold ads stay public (tagged "Sold") so shared links keep working.
  const preview =
    row.status !== ListingStatus.ACTIVE && row.status !== ListingStatus.SOLD;
  if (preview && !canManageListing(user, row.sellerId)) return null;
  return {
    listing: toPublicDto(row),
    status: row.status,
    preview,
    isOwner: !!user && user.id === row.sellerId,
    rejectionReason: preview ? row.rejectionReason : null,
  };
}

export async function getFeaturedListings(
  limit = 6,
): Promise<ListingPublicDto[]> {
  const rows = await repo.findFeatured(limit);
  return rows.map(toPublicDto);
}

export async function getLatestListings(
  limit = 6,
): Promise<ListingPublicDto[]> {
  const rows = await repo.findLatest(limit);
  return rows.map(toPublicDto);
}

export async function getSimilarListings(
  category: VehicleCategoryCode,
  excludeSlug: string,
  limit = 3,
  country?: string,
): Promise<ListingPublicDto[]> {
  const rows = await repo.findSimilar(category, excludeSlug, limit, country);
  return rows.map(toPublicDto);
}

export async function getMakesForCategory(category: VehicleCategoryCode) {
  return repo.findMakesForCategory(category);
}

/** Makes with at least one live ad (for "Popular makes" links). */
export async function getMakesWithListings(category: VehicleCategoryCode) {
  return repo.findMakesWithActiveListings(category);
}

const ALL_CATEGORIES = ALL_CATEGORY_CODES;

/**
 * When a keyword finds nothing in one category, report the other categories
 * where it does match (for example "harley" searched under Cars).
 */
export async function getKeywordMatchesElsewhere(
  keyword: string,
  current: VehicleCategoryCode,
) {
  const others = ALL_CATEGORIES.filter((c) => c !== current);
  const counts = await repo.countKeywordMatches(keyword, others);
  return counts.filter((c) => c.count > 0);
}

/**
 * Transition a listing through the state machine.
 * Ownership and actor role are enforced here (never trust the client).
 */
export async function transitionListing(input: {
  listingId: string;
  to: ListingStatus;
  actor: LifecycleActor;
  user: SessionUser | null;
  rejectionReason?: string;
}) {
  const row = await repo.findListingById(input.listingId);
  if (!row) throw new Error("NOT_FOUND");

  if (input.actor === "user") {
    assertCanManageListing(input.user, row.sellerId);
    if (isModerator(input.user) && input.user?.id !== row.sellerId) {
      // Moderators use actor "moderator" for moderation transitions
      throw new Error("FORBIDDEN");
    }
  } else if (input.actor === "moderator") {
    if (!isModerator(input.user)) throw new Error("FORBIDDEN");
  }

  assertTransition(row.status, input.to, input.actor);

  const now = new Date();
  const data: Parameters<typeof repo.updateListingStatus>[1] = {
    status: input.to,
  };

  if (input.to === ListingStatus.PENDING) data.submittedAt = now;
  if (input.to === ListingStatus.ACTIVE) {
    data.approvedAt = now;
    data.rejectedAt = null;
    data.rejectionReason = null;
    // Approval (from PENDING) and renewal (from EXPIRED) start a new 60-day run.
    // Without this, ads submitted through PATCH never got an expiry date.
    if (
      row.status === ListingStatus.EXPIRED ||
      row.status === ListingStatus.PENDING
    ) {
      data.expiresAt = new Date(now.getTime() + LISTING_RUN_MS);
    }
  }
  if (input.to === ListingStatus.REJECTED) {
    data.rejectedAt = now;
    data.rejectionReason = input.rejectionReason ?? "Rejected by moderator";
  }
  if (input.to === ListingStatus.SOLD) data.soldAt = now;
  if (input.to === ListingStatus.REMOVED) data.removedAt = now;

  const updated = await repo.updateListingStatus(input.listingId, data);
  const dto = toPublicDto(updated);
  // ACTIVE is only an "approved" notice when a moderator approved it, not
  // when the seller un-pauses or renews.
  const notifies =
    input.to === ListingStatus.PENDING ||
    input.to === ListingStatus.REJECTED ||
    input.to === ListingStatus.EXPIRED ||
    // Moderator decisions on someone's ad: approval and removal. A seller
    // removing or un-pausing their own ad needs no notice.
    (input.to === ListingStatus.ACTIVE && input.actor === "moderator") ||
    (input.to === ListingStatus.REMOVED && input.actor === "moderator");
  if (notifies) {
    const cycleAt =
      input.to === ListingStatus.PENDING
        ? updated.submittedAt
        : input.to === ListingStatus.ACTIVE
          ? updated.approvedAt
          : input.to === ListingStatus.REJECTED
            ? updated.rejectedAt
            : input.to === ListingStatus.REMOVED
              ? updated.removedAt
              : updated.expiresAt;
    const { notifyListingEvent } =
      await import("@/modules/notifications/events");
    await notifyListingEvent({
      sellerId: updated.sellerId,
      listingId: updated.id,
      slug: updated.slug,
      title: updated.title,
      status: input.to as
        "PENDING" | "ACTIVE" | "REJECTED" | "REMOVED" | "EXPIRED",
      reason: input.rejectionReason,
      cycleAt,
    }).catch((err) => console.error("listing notification", err));
  }
  return dto;
}
