import type { Prisma } from "@/generated/prisma/client";
import { ListingStatus, Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  CATEGORY_CODE_TO_ENUM,
  PAGE_SIZE,
  type ListingQuery,
  type ListingSort,
  type VehicleCategoryCode,
} from "./types";
import { keywordTerms, termVariants } from "./keyword";
import { mobileSearchDigits, PATTERN_SPEC_KEY, type MobilePattern } from "./mobile-numbers";
import { invalidatePublicListings } from "./invalidate";
import { rangeToAed } from "@/lib/currency";
import { boostTier, planBoostedPage, rankBoosted } from "@/modules/payments/boosts";
import { amenitySpecKey, areaUnitFor, toSqm, type PropertyAmenity } from "./property";

const publicInclude = {
  category: true,
  make: true,
  model: true,
  trim: true,
  emirate: true,
  city: true,
  images: { orderBy: { sortOrder: "asc" as const } },
  video: true,
  promotions: {
    where: { status: "ACTIVE" as const },
    select: { type: true, status: true, endsAt: true },
  },
  seller: {
    include: {
      profile: true,
      dealerProfile: true,
    },
  },
} satisfies Prisma.ListingInclude;

function sortToOrderBy(
  sort: ListingSort,
): Prisma.ListingOrderByWithRelationInput[] {
  switch (sort) {
    case "priceAsc":
      return [{ priceAed: "asc" }, { id: "asc" }];
    case "priceDesc":
      return [{ priceAed: "desc" }, { id: "asc" }];
    case "mileageAsc":
      return [{ mileageKm: "asc" }, { id: "asc" }];
    case "yearDesc":
      return [{ year: "desc" }, { id: "asc" }];
    default:
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
}

function upper(v: string | undefined): string | undefined {
  return v ? v.toUpperCase() : undefined;
}

function mobileKeyword(word: string): Prisma.ListingWhereInput[] {
  // Only words that are all digits; a single digit would match almost any number.
  if (!/^\+?\d+$/.test(word)) return [];
  const digits = mobileSearchDigits(word);
  return digits.length < 2
    ? []
    : [{ specs: { path: ["mobileNumber"], string_contains: digits } }];
}

/**
 * One condition per keyword word: each word (or one of its spelling variants)
 * must appear in the title, description, or the make/model name in English
 * or Arabic. So "land cruiser", "G63" and "تويوتا" all find their ads.
 */
function keywordWhere(keyword: string): Prisma.ListingWhereInput[] {
  return keywordTerms(keyword).map((term) => ({
    OR: termVariants(term).flatMap((v) => [
      { title: { contains: v, mode: "insensitive" as const } },
      { description: { contains: v, mode: "insensitive" as const } },
      { make: { nameEn: { contains: v, mode: "insensitive" as const } } },
      { make: { nameAr: { contains: v, mode: "insensitive" as const } } },
      { model: { nameEn: { contains: v, mode: "insensitive" as const } } },
      { model: { nameAr: { contains: v, mode: "insensitive" as const } } },
      { customMake: { contains: v, mode: "insensitive" as const } },
      { customModel: { contains: v, mode: "insensitive" as const } },
      // Number plates: "1234" finds the plate even if the title was edited.
      { specs: { path: ["plateNumber"], string_contains: v } },
      { specs: { path: ["plateCode"], equals: v.toUpperCase() } },
      // Mobile numbers: "050 123" finds 0501237777 (stored without the 0).
      ...mobileKeyword(v),
      // Property: developer names and permit numbers are searchable too.
      {
        specs: {
          path: ["developer"],
          string_contains: v,
          mode: "insensitive" as const,
        },
      },
      { specs: { path: ["permitNumber"], equals: v } },
    ]),
  }));
}

/**
 * Public pages only show ads from countries that are switched on, so adding a
 * country's data (or dev sample ads) never exposes it before launch.
 */
const SOLD_VISIBLE_MS = 14 * 24 * 60 * 60 * 1000;

const IN_ACTIVE_COUNTRY = { emirate: { country: { isActive: true } } } as const;

/** Build Prisma where for server-side filters (playbook §7.3). */
export function buildSearchWhere(q: ListingQuery): Prisma.ListingWhereInput {
  const and: Prisma.ListingWhereInput[] = [
    {
      OR: [
        { status: ListingStatus.ACTIVE },
        // Recently sold ads stay listed with a "Sold" tag for two weeks.
        {
          status: ListingStatus.SOLD,
          soldAt: { gte: new Date(Date.now() - SOLD_VISIBLE_MS) },
        },
      ],
    },
    IN_ACTIVE_COUNTRY,
    { category: { code: CATEGORY_CODE_TO_ENUM[q.category] } },
  ];

  if (q.keyword) and.push(...keywordWhere(q.keyword));
  if (q.make) {
    and.push({ make: { nameEn: { equals: q.make, mode: "insensitive" } } });
  }
  if (q.model) {
    and.push({ model: { nameEn: { equals: q.model, mode: "insensitive" } } });
  }
  if (q.country) and.push({ countryCode: q.country });
  if (q.priceMin != null || q.priceMax != null) {
    // Typed in the browsed currency; compared on the AED equivalent so every
    // country's ads can be filtered and sorted together.
    const aed = rangeToAed({ min: q.priceMin, max: q.priceMax }, q.currency);
    if (aed.min != null) and.push({ priceAed: { gte: aed.min } });
    if (aed.max != null) and.push({ priceAed: { lte: aed.max } });
  }
  if (q.yearMin != null) and.push({ year: { gte: q.yearMin } });
  if (q.yearMax != null) and.push({ year: { lte: q.yearMax } });
  if (q.mileageMax != null) and.push({ mileageKm: { lte: q.mileageMax } });
  if (q.emirate) and.push({ emirate: { code: q.emirate.toUpperCase() } });
  if (q.sellerType === "dealer") {
    and.push({ seller: { role: Role.DEALER } });
  } else if (q.sellerType === "individual") {
    and.push({ seller: { role: Role.INDIVIDUAL } });
  }

  // Category-specific specs (stored uppercase in seed)
  if (q.condition) {
    // Older wizard ads stored condition in lowercase, so match both.
    and.push({
      OR: [
        { specs: { path: ["condition"], equals: upper(q.condition) } },
        { specs: { path: ["condition"], equals: q.condition.toLowerCase() } },
      ],
    });
  }
  if (q.transmission) {
    and.push({
      specs: { path: ["transmission"], equals: upper(q.transmission) },
    });
  }
  if (q.fuelType) {
    and.push({
      specs: { path: ["fuelType"], equals: upper(q.fuelType) },
    });
  }
  if (q.regionalSpec) {
    and.push({
      specs: { path: ["regionalSpec"], equals: upper(q.regionalSpec) },
    });
  }
  if (q.motoType) {
    and.push({
      specs: { path: ["motorcycleType"], equals: q.motoType.toLowerCase() },
    });
  }
  if (q.boatType) {
    and.push({
      specs: { path: ["boatType"], equals: q.boatType.toLowerCase() },
    });
  }

  if (q.plateEmirate) {
    and.push({ specs: { path: ["plateEmirate"], equals: q.plateEmirate } });
  }
  if (q.plateType) {
    and.push({ specs: { path: ["plateType"], equals: q.plateType } });
  }
  if (q.plateCode) {
    and.push({ specs: { path: ["plateCode"], equals: q.plateCode } });
  }
  if (q.plateDigits) {
    // Digit count = length of the stored number, so match the number's shape.
    and.push({ specs: { path: ["plateDigits"], equals: Number(q.plateDigits) } });
  }

  if (q.category === "property") and.push(...propertyWhere(q));
  if (q.category === "mobile-numbers") and.push(...mobileWhere(q));

  return { AND: and };
}

/** Mobile-number filters on the specs JSON (see mobile-numbers.ts for the keys). */
function mobileWhere(q: ListingQuery): Prisma.ListingWhereInput[] {
  const and: Prisma.ListingWhereInput[] = [];
  const eq = (key: string, value: string | boolean) =>
    and.push({ specs: { path: [key], equals: value } });
  if (q.numberContains) {
    and.push({ specs: { path: ["mobileNumber"], string_contains: q.numberContains } });
  }
  if (q.numberEnds) {
    and.push({ specs: { path: ["mobileNumber"], string_ends_with: q.numberEnds } });
  }
  if (q.operator) eq("mobileOperator", q.operator);
  if (q.numberPrefix) eq("mobilePrefix", q.numberPrefix);
  if (q.mobilePlan) eq("mobilePlan", q.mobilePlan);
  if (q.numberClass) eq("mobileClass", q.numberClass);
  if (q.pattern) eq(PATTERN_SPEC_KEY[q.pattern as MobilePattern], true);
  return and;
}

/** Real-estate filters on the specs JSON (see property.ts for the keys). */
function propertyWhere(q: ListingQuery): Prisma.ListingWhereInput[] {
  const and: Prisma.ListingWhereInput[] = [];
  const eq = (key: string, value: string | number | boolean) =>
    and.push({ specs: { path: [key], equals: value } });
  if (q.purpose) eq("propertyPurpose", q.purpose);
  if (q.propertyType) eq("propertyType", q.propertyType);
  if (q.beds != null) {
    // "7" in the filter means 7 or more bedrooms.
    const n = Number(q.beds);
    and.push(
      n >= 7
        ? { specs: { path: ["bedrooms"], gte: n } }
        : { specs: { path: ["bedrooms"], equals: n } },
    );
  }
  if (q.bathsMin != null) {
    and.push({ specs: { path: ["bathrooms"], gte: q.bathsMin } });
  }
  if (q.areaMin != null || q.areaMax != null) {
    // Typed in the browsed country's unit; stored ads are compared in sqm.
    const unit = areaUnitFor(q.country);
    if (q.areaMin != null) {
      and.push({ specs: { path: ["areaSqm"], gte: toSqm(q.areaMin, unit) } });
    }
    if (q.areaMax != null) {
      and.push({ specs: { path: ["areaSqm"], lte: toSqm(q.areaMax, unit) } });
    }
  }
  if (q.furnishing) eq("furnishing", q.furnishing);
  if (q.completion) eq("completionStatus", q.completion);
  if (q.rentFrequency) eq("rentFrequency", q.rentFrequency);
  for (const a of q.amenities ?? []) {
    eq(amenitySpecKey(a as PropertyAmenity), true);
  }
  return and;
}

/** Ads with a paid boost that is running right now. */
function hasActiveBoost(now: Date): Prisma.ListingWhereInput {
  return { promotions: { some: { status: "ACTIVE", endsAt: { gt: now } } } };
}

/** Upper bound on boosted ads ranked in memory per search; far above real demand. */
const MAX_BOOSTED_RANKED = 300;

/**
 * Default ordering with paid boosts: boosted ads first (Premium, then
 * Featured, then Urgent, newest first inside a tier), then everything else
 * newest first. Other sorts (price, mileage, year) are never overridden, so
 * a buyer sorting by price sees honest results.
 */
async function searchBoostedFirst(q: ListingQuery, where: Prisma.ListingWhereInput) {
  const now = new Date();
  const [boostedRows, regularCount] = await Promise.all([
    prisma.listing.findMany({
      where: { AND: [where, hasActiveBoost(now)] },
      select: {
        id: true,
        createdAt: true,
        promotions: {
          where: { status: "ACTIVE", endsAt: { gt: now } },
          select: { type: true, status: true, endsAt: true },
        },
      },
      take: MAX_BOOSTED_RANKED,
    }),
    prisma.listing.count({ where: { AND: [where, { NOT: hasActiveBoost(now) }] } }),
  ]);
  const ranked = rankBoosted(
    boostedRows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      tier: boostTier(r.promotions, now),
    })),
  );

  const total = ranked.length + regularCount;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(q.page, totalPages);
  const plan = planBoostedPage({ boostedCount: ranked.length, page, pageSize: PAGE_SIZE });

  const boostedIds = ranked.slice(plan.boostedStart, plan.boostedEnd).map((r) => r.id);
  const [boostedPage, regularPage] = await Promise.all([
    boostedIds.length
      ? prisma.listing.findMany({
          where: { id: { in: boostedIds } },
          include: publicInclude,
        })
      : [],
    plan.regularTake > 0
      ? prisma.listing.findMany({
          where: { AND: [where, { NOT: hasActiveBoost(now) }] },
          include: publicInclude,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip: plan.regularSkip,
          take: plan.regularTake,
        })
      : [],
  ]);
  const byId = new Map(boostedPage.map((r) => [r.id, r]));
  const rows = [
    ...boostedIds.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r),
    ...regularPage,
  ];
  return { rows, total, page, totalPages };
}

export async function searchListings(q: ListingQuery) {
  const where = buildSearchWhere(q);
  if (q.sort === "newest") return searchBoostedFirst(q, where);

  const findPage = (page: number) =>
    prisma.listing.findMany({
      where,
      include: publicInclude,
      orderBy: sortToOrderBy(q.sort),
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });

  // Count and fetch in parallel: one database round trip instead of two.
  const [total, firstTry] = await Promise.all([
    prisma.listing.count({ where }),
    findPage(q.page),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(q.page, totalPages);
  // Rare: a page number past the end. Fetch the real last page instead.
  const rows = page === q.page ? firstTry : await findPage(page);

  return { rows, total, page, totalPages };
}

/** Number of ads matching a query, without loading any of them. */
export async function countListings(q: ListingQuery) {
  return prisma.listing.count({ where: buildSearchWhere(q) });
}

export async function findActiveBySlug(slug: string) {
  return prisma.listing.findFirst({
    where: { slug, status: ListingStatus.ACTIVE },
    include: publicInclude,
  });
}

export async function findBySlug(slug: string) {
  return prisma.listing.findFirst({
    where: { slug },
    include: publicInclude,
  });
}

/**
 * Homepage "Featured" row: ads with a running Featured or Premium boost,
 * Premium first, newest first inside a tier.
 */
export async function findFeatured(limit = 6, country?: string) {
  const now = new Date();
  const rows = await prisma.listing.findMany({
    where: {
      status: ListingStatus.ACTIVE,
      ...IN_ACTIVE_COUNTRY,
      ...(country ? { countryCode: country } : {}),
      promotions: {
        some: {
          type: { in: ["FEATURED", "PREMIUM"] },
          status: "ACTIVE",
          endsAt: { gt: now },
        },
      },
    },
    include: publicInclude,
    orderBy: [{ createdAt: "desc" }],
    take: Math.max(limit * 5, 30),
  });
  return rankBoosted(
    rows.map((r) => ({ row: r, id: r.id, createdAt: r.createdAt, tier: boostTier(r.promotions, now) })),
  )
    .slice(0, limit)
    .map((r) => r.row);
}

export async function findLatest(limit = 6, country?: string) {
  return prisma.listing.findMany({
    where: {
      status: ListingStatus.ACTIVE,
      ...IN_ACTIVE_COUNTRY,
      ...(country ? { countryCode: country } : {}),
    },
    include: publicInclude,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: limit,
  });
}

export async function findSimilar(
  category: VehicleCategoryCode,
  excludeSlug: string,
  limit = 3,
  country?: string,
) {
  return prisma.listing.findMany({
    where: {
      status: ListingStatus.ACTIVE,
      slug: { not: excludeSlug },
      ...IN_ACTIVE_COUNTRY,
      ...(country ? { countryCode: country } : {}),
      category: { code: CATEGORY_CODE_TO_ENUM[category] },
    },
    include: publicInclude,
    orderBy: [{ createdAt: "desc" }],
    take: limit,
  });
}

/** Makes with their models, for the make and model filter dropdowns. */
export async function findMakesForCategory(
  category: VehicleCategoryCode,
): Promise<{ name: string; models: string[] }[]> {
  const rows = await prisma.vehicleMake.findMany({
    where: {
      isActive: true,
      category: { code: CATEGORY_CODE_TO_ENUM[category] },
    },
    orderBy: { nameEn: "asc" },
    select: {
      nameEn: true,
      models: { orderBy: { nameEn: "asc" }, select: { nameEn: true } },
    },
  });
  return rows.map((r) => ({
    name: r.nameEn,
    models: r.models.map((m) => m.nameEn),
  }));
}

/** Makes that have at least one live ad, so links never lead to an empty page. */
export async function findMakesWithActiveListings(
  category: VehicleCategoryCode,
  country?: string,
) {
  const rows = await prisma.vehicleMake.findMany({
    where: {
      isActive: true,
      category: { code: CATEGORY_CODE_TO_ENUM[category] },
      listings: {
        some: {
          status: ListingStatus.ACTIVE,
          ...IN_ACTIVE_COUNTRY,
          ...(country ? { countryCode: country } : {}),
        },
      },
    },
    orderBy: { nameEn: "asc" },
    select: { nameEn: true },
  });
  return rows.map((r) => r.nameEn);
}

/** Live ads matching a keyword in each of the given categories. */
export async function countKeywordMatches(
  keyword: string,
  categories: VehicleCategoryCode[],
): Promise<{ category: VehicleCategoryCode; count: number }[]> {
  return Promise.all(
    categories.map(async (category) => ({
      category,
      count: await prisma.listing.count({
        where: {
          AND: [
            { status: ListingStatus.ACTIVE },
            { category: { code: CATEGORY_CODE_TO_ENUM[category] } },
            ...keywordWhere(keyword),
          ],
        },
      }),
    })),
  );
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The dealer (company or broker) profile behind an account, if it has one. */
export async function findDealerProfileByUserId(userId: string) {
  return prisma.dealerProfile.findUnique({
    where: { userId },
    select: { businessName: true, verificationStatus: true },
  });
}

export async function findListingById(id: string) {
  // The id column is a UUID; querying with a slug would make Postgres throw.
  if (!UUID_RE.test(id)) return null;
  return prisma.listing.findUnique({
    where: { id },
    include: publicInclude,
  });
}

export async function updateListingStatus(
  id: string,
  data: Prisma.ListingUpdateInput,
) {
  const result = await prisma.listing.update({ where: { id }, data, include: publicInclude });
  invalidatePublicListings();
  return result;
}

export async function findSellerListings(
  sellerId: string,
  status?: ListingStatus,
) {
  return prisma.listing.findMany({
    where: {
      sellerId,
      ...(status ? { status } : { status: { not: ListingStatus.REMOVED } }),
    },
    include: { ...publicInclude, _count: { select: { favorites: true } } },
    orderBy: [{ updatedAt: "desc" }],
  });
}

export async function createListing(data: Prisma.ListingCreateInput) {
  return prisma.listing.create({ data, include: publicInclude });
}

export async function updateListing(
  id: string,
  data: Prisma.ListingUpdateInput,
) {
  const result = await prisma.listing.update({ where: { id }, data, include: publicInclude });
  invalidatePublicListings();
  return result;
}

export async function findCategoryByCode(code: VehicleCategoryCode) {
  return prisma.category.findUnique({
    where: { code: CATEGORY_CODE_TO_ENUM[code] },
  });
}

/** A region with its country, so callers know the currency and whether the country is open. */
export async function findEmirateByCode(code: string) {
  return prisma.emirate.findUnique({
    where: { code: code.toUpperCase() },
    include: { country: true },
  });
}

export async function cityBelongsToEmirate(cityId: string, emirateId: string) {
  const city = await prisma.city.findFirst({
    where: { id: cityId, emirateId },
    select: { id: true },
  });
  return !!city;
}

export async function listCitiesByEmirate(emirateId: string) {
  return prisma.city.findMany({
    where: { emirateId },
    orderBy: { nameEn: "asc" },
  });
}

export async function listMakesWithModels(category: VehicleCategoryCode) {
  return prisma.vehicleMake.findMany({
    where: {
      isActive: true,
      category: { code: CATEGORY_CODE_TO_ENUM[category] },
    },
    include: {
      models: {
        include: { trims: true },
        orderBy: { nameEn: "asc" },
      },
    },
    orderBy: { nameEn: "asc" },
  });
}

export async function addListingImage(data: {
  listingId: string;
  objectKey: string;
  mime: string;
  sizeBytes: number;
  sortOrder: number;
  isPrimary: boolean;
}) {
  const result = await prisma.listingImage.create({ data });
  invalidatePublicListings();
  return result;
}

export async function listListingImages(listingId: string) {
  return prisma.listingImage.findMany({
    where: { listingId },
    orderBy: { sortOrder: "asc" },
  });
}

export async function deleteListingImageRow(id: string) {
  const result = await prisma.listingImage.delete({ where: { id } });
  invalidatePublicListings();
  return result;
}

export async function countListingImages(listingId: string) {
  return prisma.listingImage.count({ where: { listingId } });
}

export async function upsertListingVideo(data: {
  listingId: string;
  provider: "YOUTUBE" | "INSTAGRAM" | "TIKTOK";
  originalUrl: string;
  embedUrl: string | null;
}) {
  const result = await prisma.listingVideo.upsert({
    where: { listingId: data.listingId },
    create: data,
    update: {
      provider: data.provider,
      originalUrl: data.originalUrl,
      embedUrl: data.embedUrl,
    },
  });
  invalidatePublicListings();
  return result;
}

export async function deleteListingVideo(listingId: string) {
  const result = await prisma.listingVideo.deleteMany({ where: { listingId } });
  invalidatePublicListings();
  return result;
}

export async function addFavorite(userId: string, listingId: string) {
  return prisma.favorite.upsert({
    where: { userId_listingId: { userId, listingId } },
    create: { userId, listingId },
    update: {},
  });
}

export async function removeFavorite(userId: string, listingId: string) {
  return prisma.favorite.deleteMany({ where: { userId, listingId } });
}

export async function listFavorites(userId: string) {
  return prisma.favorite.findMany({
    where: { userId, listing: { status: ListingStatus.ACTIVE } },
    include: { listing: { include: publicInclude } },
    orderBy: { createdAt: "desc" },
  });
}

/** Just the saved ad ids, for heart icons on listing cards. */
export async function listFavoriteIds(userId: string) {
  const rows = await prisma.favorite.findMany({
    where: { userId },
    select: { listingId: true },
  });
  return rows.map((r) => r.listingId);
}

export async function isFavorited(userId: string, listingId: string) {
  const row = await prisma.favorite.findUnique({
    where: { userId_listingId: { userId, listingId } },
  });
  return !!row;
}
