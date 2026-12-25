import { statsFromRow } from "@/modules/listings/engagement";
import {
  DealerVerificationStatus,
  ListingStatus,
  Prisma,
  Role,
  VideoProvider,
} from "@/generated/prisma/client";
import { parseVideoUrl } from "@/lib/video";
import { toPublicDto } from "./mappers";
import {
  assertCanManageListing,
  assertOwnsListing,
  type SessionUser,
} from "./policies";
import * as repo from "./repository";
import { isCurrency, maxPriceFor, toAedEquivalent } from "@/lib/currency";
import type { CurrencyCode, GccCode } from "@/lib/gcc";
import { assertListingQuota } from "@/modules/payments/service";
import { slugifyTitle } from "./slug";
import { readPlateSpecs } from "./plates";
import { MOBILE_SPEC_KEYS, mobileToSpecs, readMobileSpecs } from "./mobile-numbers";
import {
  PROPERTY_SPEC_KEYS,
  parsePropertySpecs,
  propertyToSpecs,
} from "./property";
import { transitionListing } from "./service";
import { canTransition } from "./lifecycle";
import type { ListingWriteInput } from "./write-schemas";
import {
  CATEGORY_CODE_TO_ENUM,
  CATEGORY_ENUM_TO_CODE,
  type VehicleCategoryCode,
} from "./types";
import { publicUrlForKey } from "@/lib/storage/local";
import { isAdApprovalRequired } from "@/lib/remote-config-server";
import { invalidatePublicListings } from "@/modules/listings/invalidate";
import { submissionFields } from "./submission";

/**
 * Real estate is posted by verified companies and brokers only, never by
 * individuals. A verified account is a dealer whose profile has been approved.
 * `companyName` prefills the declaration form.
 */
export async function getPropertyAccess(
  user: SessionUser,
): Promise<{ allowed: boolean; companyName: string }> {
  if (user.role !== Role.DEALER) return { allowed: false, companyName: "" };
  const profile = await repo.findDealerProfileByUserId(user.id);
  return {
    allowed: profile?.verificationStatus === DealerVerificationStatus.APPROVED,
    companyName: profile?.businessName ?? "",
  };
}

async function assertCanPostProperty(user: SessionUser) {
  if (!(await getPropertyAccess(user)).allowed) {
    throw new Error("PROPERTY_VERIFIED_ONLY");
  }
}

/** The fields an admin vets on a property ad: a change sends a live ad back to review. */
const DECLARATION_KEYS = [
  "permitNumber",
  "brokerBrn",
  "companyName",
  "companyOrn",
] as const;

function declarationChanged(
  before: Prisma.JsonValue,
  after: Record<string, unknown>,
) {
  const b = (before ?? {}) as Record<string, unknown>;
  return DECLARATION_KEYS.some((k) => (b[k] ?? null) !== (after[k] ?? null));
}

function emptyToNull(v: string | null | undefined): string | null {
  if (!v || v.trim() === "") return null;
  return v.trim();
}

async function resolveVideo(videoUrl: string | null | undefined) {
  const raw = emptyToNull(videoUrl ?? null);
  if (!raw) return null;
  const parsed = parseVideoUrl(raw);
  if (!parsed) throw new Error("INVALID_VIDEO_URL");
  const provider =
    parsed.provider === "youtube"
      ? VideoProvider.YOUTUBE
      : parsed.provider === "instagram"
        ? VideoProvider.INSTAGRAM
        : VideoProvider.TIKTOK;
  return {
    provider,
    originalUrl: parsed.watchUrl,
    embedUrl: parsed.embedUrl,
  };
}

/**
 * Plates have no make, model, year or mileage; their identity is the
 * emirate + code + number. Store only those (plus the derived digit count the
 * filters use) so a crafted request cannot attach vehicle fields to a plate.
 */
function normalizeCategoryFields(data: ListingWriteInput, countryCode: string) {
  if (data.category === "mobile-numbers") {
    // The number has to be a real mobile format for the ad's own country.
    const country = countryCode as GccCode;
    const mobile = readMobileSpecs(data.specs, country);
    if (!mobile) throw new Error("INVALID_MOBILE_NUMBER");
    return {
      specs: mobileToSpecs(mobile, country),
      makeId: null,
      modelId: null,
      customMake: null,
      customModel: null,
      trimId: null,
      year: null,
      mileageKm: null,
    };
  }
  if (data.category === "property") {
    // Only the keys that apply to this purpose and type are kept (a rental
    // never stores an off-plan payment plan, land never stores bedrooms).
    const parsed = parsePropertySpecs(data.specs, { strict: true });
    if (!parsed.ok) throw new Error("INVALID_PROPERTY");
    return {
      specs: propertyToSpecs(parsed.value),
      makeId: null,
      modelId: null,
      customMake: null,
      customModel: null,
      trimId: null,
      // Year built (optional).
      year: data.year ?? null,
      mileageKm: null,
    };
  }
  if (data.category !== "plates") {
    // A typed name replaces the catalog link, never sits beside it: a typed
    // make has no catalog models, so its model (and trim) are typed too.
    const customMake = data.customMake?.trim() || null;
    const customModel = data.customModel?.trim() || null;
    const makeId = customMake ? null : (data.makeId ?? null);
    const modelId = customMake || customModel ? null : (data.modelId ?? null);
    return {
      specs: data.specs,
      makeId,
      modelId,
      customMake,
      customModel: makeId || customMake ? customModel : null,
      trimId: customMake || customModel ? null : (data.trimId ?? null),
      year: data.year ?? null,
      mileageKm: data.mileageKm ?? null,
    };
  }
  const plate = readPlateSpecs(data.specs);
  if (!plate) throw new Error("INVALID_PLATE");
  return {
    specs: {
      plateEmirate: plate.emirate,
      plateCode: plate.code,
      plateNumber: plate.number,
      plateType: plate.type,
      plateDigits: plate.number.length,
    },
    makeId: null,
    modelId: null,
    customMake: null,
    customModel: null,
    trimId: null,
    year: null,
    mileageKm: null,
  };
}

/**
 * Price, currency and country for a write. The currency always comes from the
 * region's country (a Saudi ad is in riyals whatever the client sent), and the
 * AED equivalent is worked out here so filters and sorting stay correct.
 */
function resolvePricing(
  data: ListingWriteInput,
  region: { country: { code: string; currency: string; isActive: boolean } },
) {
  if (!region.country.isActive) throw new Error("COUNTRY_UNAVAILABLE");
  const currency = region.country.currency as CurrencyCode;
  if (!isCurrency(currency)) throw new Error("INVALID_PRICE");
  const price = data.price ?? data.priceAed;
  if (price == null || !Number.isInteger(price) || price <= 0) {
    throw new Error("INVALID_PRICE");
  }
  if (price > maxPriceFor(currency)) throw new Error("INVALID_PRICE");
  return {
    price,
    currency,
    priceAed: toAedEquivalent(price, currency),
    countryCode: region.country.code,
  };
}

export async function createSellerListing(input: {
  user: SessionUser;
  data: ListingWriteInput;
}) {
  const description = input.data.description;
  const { findProhibitedTerms } = await import("@/modules/moderation/policy");
  const hits = await findProhibitedTerms(`${input.data.title}\n${description}`);
  if (hits.length > 0) throw new Error("PROHIBITED_CONTENT");
  const isProperty = input.data.category === "property";
  if (isProperty) await assertCanPostProperty(input.user);

  const category = await repo.findCategoryByCode(input.data.category);
  if (!category) throw new Error("INVALID_CATEGORY");

  const emirate = await repo.findEmirateByCode(input.data.emirateCode);
  if (!emirate) throw new Error("INVALID_EMIRATE");
  if (!(await repo.cityBelongsToEmirate(input.data.cityId, emirate.id))) {
    throw new Error("INVALID_CITY");
  }
  // Validate the video before writing, so a bad link cannot leave a
  // half-saved listing behind (the wizard would then create a duplicate).
  const video = await resolveVideo(input.data.videoUrl);

  // Quota is used when an ad is submitted, not when a draft is saved.
  if (input.data.submit) await assertListingQuota(input.user);
  const now = new Date();
  const submitted = input.data.submit
    ? // Property ads are always reviewed, whatever the approval switch says.
      submissionFields(isProperty || (await isAdApprovalRequired()), now)
    : null;
  const status = submitted?.status ?? ListingStatus.DRAFT;

  const fields = normalizeCategoryFields(input.data, emirate.country.code);
  const row = await repo.createListing({
    seller: { connect: { id: input.user.id } },
    category: { connect: { id: category.id } },
    status,
    title: input.data.title,
    slug: slugifyTitle(input.data.title),
    description: input.data.description,
    ...resolvePricing(input.data, emirate),
    negotiable: input.data.negotiable,
    make: fields.makeId ? { connect: { id: fields.makeId } } : undefined,
    model: fields.modelId ? { connect: { id: fields.modelId } } : undefined,
    trim: fields.trimId ? { connect: { id: fields.trimId } } : undefined,
    customMake: fields.customMake,
    customModel: fields.customModel,
    year: fields.year,
    mileageKm: fields.mileageKm,
    emirate: { connect: { id: emirate.id } },
    city: { connect: { id: input.data.cityId } },
    area: input.data.areaId ? { connect: { id: input.data.areaId } } : undefined,
    specs: fields.specs as Prisma.InputJsonValue,
    contactPhone: emptyToNull(input.data.contactPhone),
    contactWhatsapp: emptyToNull(input.data.contactWhatsapp),
    submittedAt: submitted?.submittedAt ?? null,
    approvedAt: submitted?.approvedAt ?? null,
    expiresAt: submitted?.expiresAt ?? null,
  });

  if (video) {
    await repo.upsertListingVideo({ listingId: row.id, ...video });
  }

  if (status === ListingStatus.ACTIVE) invalidatePublicListings();

  const fresh = await repo.findListingById(row.id);
  if (
    fresh &&
    (status === ListingStatus.PENDING || status === ListingStatus.ACTIVE)
  ) {
    const { notifyListingEvent } = await import("@/modules/notifications/events");
    await notifyListingEvent({
      sellerId: input.user.id,
      listingId: fresh.id,
      slug: fresh.slug,
      title: fresh.title,
      status,
      cycleAt:
        status === ListingStatus.ACTIVE ? fresh.approvedAt : fresh.submittedAt,
    }).catch((err) => console.error("listing notification", err));
  }
  return toPublicDto(fresh!);
}

export async function updateSellerListing(input: {
  user: SessionUser;
  listingId: string;
  data: ListingWriteInput;
}) {
  const existing = await repo.findListingById(input.listingId);
  if (!existing) throw new Error("NOT_FOUND");
  assertOwnsListing(input.user, existing.sellerId);

  if (
    existing.status !== ListingStatus.DRAFT &&
    existing.status !== ListingStatus.REJECTED &&
    existing.status !== ListingStatus.PAUSED &&
    existing.status !== ListingStatus.ACTIVE &&
    existing.status !== ListingStatus.PENDING
  ) {
    throw new Error("NOT_EDITABLE");
  }

  // Edits must pass the same banned-words check as new ads.
  const { findProhibitedTerms } = await import("@/modules/moderation/policy");
  const hits = await findProhibitedTerms(
    `${input.data.title}
${input.data.description}`,
  );
  if (hits.length > 0) throw new Error("PROHIBITED_CONTENT");
  const isProperty = input.data.category === "property";
  if (isProperty) await assertCanPostProperty(input.user);

  const category = await repo.findCategoryByCode(input.data.category);
  if (!category) throw new Error("INVALID_CATEGORY");
  const emirate = await repo.findEmirateByCode(input.data.emirateCode);
  if (!emirate) throw new Error("INVALID_EMIRATE");
  if (!(await repo.cityBelongsToEmirate(input.data.cityId, emirate.id))) {
    throw new Error("INVALID_CITY");
  }
  const video = await resolveVideo(input.data.videoUrl);
  const fields = normalizeCategoryFields(input.data, emirate.country.code);

  let nextStatus: ListingStatus = existing.status;
  let submittedAt = existing.submittedAt;
  let approvedAt = existing.approvedAt;
  let expiresAt = existing.expiresAt;

  // Changing the text or video of a live or paused ad sends it back to a
  // moderator, so approved ads cannot be edited into something else.
  // Price, contact and spec changes stay live. With approval off, the edit
  // stays live too.
  const textChanged =
    input.data.title.trim() !== existing.title.trim() ||
    input.data.description.trim() !== existing.description.trim() ||
    (video?.originalUrl ?? null) !== (existing.video?.originalUrl ?? null);
  const submitting =
    !!input.data.submit &&
    (existing.status === ListingStatus.DRAFT ||
      existing.status === ListingStatus.REJECTED);
  // A property ad's permit, broker and company details (or its emirate) are
  // what the admin vetted, so changing them is checked again too.
  const declarationEdited =
    isProperty &&
    (declarationChanged(existing.specs, fields.specs) ||
      existing.emirate.code !== emirate.code);
  const rechecksLive =
    (textChanged || declarationEdited) &&
    (existing.status === ListingStatus.ACTIVE ||
      existing.status === ListingStatus.PAUSED);
  // Property ads are always reviewed, whatever the approval switch says.
  const approvalRequired =
    isProperty || !(submitting || rechecksLive)
      ? true
      : await isAdApprovalRequired();

  if (submitting) {
    // First submission uses a quota slot; resubmitting a rejected ad does not.
    if (!existing.submittedAt) await assertListingQuota(input.user);
    const submitted = submissionFields(approvalRequired, new Date());
    nextStatus = submitted.status;
    submittedAt = submitted.submittedAt;
    approvedAt = submitted.approvedAt;
    expiresAt = submitted.expiresAt;
  }

  if (approvalRequired && rechecksLive) {
    nextStatus = ListingStatus.PENDING;
    submittedAt = new Date();
  }

  await repo.updateListing(input.listingId, {
    category: { connect: { id: category.id } },
    status: nextStatus,
    title: input.data.title,
    description: input.data.description,
    ...resolvePricing(input.data, emirate),
    negotiable: input.data.negotiable,
    make: fields.makeId
      ? { connect: { id: fields.makeId } }
      : { disconnect: true },
    model: fields.modelId
      ? { connect: { id: fields.modelId } }
      : { disconnect: true },
    trim: fields.trimId
      ? { connect: { id: fields.trimId } }
      : { disconnect: true },
    customMake: fields.customMake,
    customModel: fields.customModel,
    year: fields.year,
    mileageKm: fields.mileageKm,
    emirate: { connect: { id: emirate.id } },
    city: { connect: { id: input.data.cityId } },
    area: input.data.areaId
      ? { connect: { id: input.data.areaId } }
      : { disconnect: true },
    specs: fields.specs as Prisma.InputJsonValue,
    contactPhone: emptyToNull(input.data.contactPhone),
    contactWhatsapp: emptyToNull(input.data.contactWhatsapp),
    submittedAt,
    approvedAt,
    expiresAt,
    ...((nextStatus === ListingStatus.PENDING ||
      nextStatus === ListingStatus.ACTIVE) &&
    existing.status === ListingStatus.REJECTED
      ? { rejectedAt: null, rejectionReason: null }
      : {}),
  });

  if (video) {
    await repo.upsertListingVideo({ listingId: input.listingId, ...video });
  } else {
    await repo.deleteListingVideo(input.listingId);
  }

  const fresh = await repo.findListingById(input.listingId);
  const publishedNow =
    nextStatus === ListingStatus.ACTIVE &&
    existing.status !== ListingStatus.ACTIVE &&
    existing.status !== ListingStatus.PAUSED;
  // Editing an ad that is already waiting for review is not a new submission.
  const newlyPending =
    nextStatus === ListingStatus.PENDING &&
    existing.status !== ListingStatus.PENDING;
  if (fresh && (newlyPending || publishedNow)) {
    const { notifyListingEvent } = await import("@/modules/notifications/events");
    await notifyListingEvent({
      sellerId: existing.sellerId,
      listingId: input.listingId,
      slug: fresh.slug,
      title: input.data.title,
      status: publishedNow ? "ACTIVE" : "PENDING",
      cycleAt: publishedNow ? fresh.approvedAt : submittedAt,
    }).catch((err) => console.error("listing notification", err));
  }
  return toPublicDto(fresh!);
}

export type SellerAction =
  | "submit"
  | "pause"
  | "reactivate"
  | "renew"
  | "sold"
  | "remove";

/** Seller actions valid from a status (same rules runSellerAction enforces). */
export function sellerActionsFor(status: ListingStatus): SellerAction[] {
  const out: SellerAction[] = [];
  if (canTransition(status, ListingStatus.PENDING, "user")) out.push("submit");
  if (canTransition(status, ListingStatus.PAUSED, "user")) out.push("pause");
  if (
    status === ListingStatus.PAUSED &&
    canTransition(status, ListingStatus.ACTIVE, "user")
  )
    out.push("reactivate");
  if (
    status === ListingStatus.EXPIRED &&
    canTransition(status, ListingStatus.ACTIVE, "user")
  )
    out.push("renew");
  if (canTransition(status, ListingStatus.SOLD, "user")) out.push("sold");
  if (canTransition(status, ListingStatus.REMOVED, "user")) out.push("remove");
  return out;
}

export async function listMyListings(user: SessionUser, status?: ListingStatus) {
  const rows = await repo.findSellerListings(user.id, status);
  // The owner also sees where each ad stands, why it was rejected, and only
  // the actions the lifecycle allows from that status.
  return rows.map((row) => ({
    ...toPublicDto(row),
    status: row.status,
    rejectionReason: row.rejectionReason,
    actions: sellerActionsFor(row.status),
    editable: EDITABLE_IN_WIZARD.includes(row.status),
    stats: statsFromRow(row),
  }));
}

export async function getMyListing(user: SessionUser, listingId: string) {
  const row = await repo.findListingById(listingId);
  if (!row) throw new Error("NOT_FOUND");
  assertCanManageListing(user, row.sellerId);
  return { dto: toPublicDto(row), row };
}

export async function runSellerAction(input: {
  user: SessionUser;
  listingId: string;
  action: "submit" | "pause" | "reactivate" | "renew" | "sold" | "remove";
}) {
  const map = {
    submit: ListingStatus.PENDING,
    pause: ListingStatus.PAUSED,
    reactivate: ListingStatus.ACTIVE,
    renew: ListingStatus.ACTIVE,
    sold: ListingStatus.SOLD,
    remove: ListingStatus.REMOVED,
  } as const;

  if (input.action === "submit") {
    const row = await repo.findListingById(input.listingId);
    // Checked before anything is read or written: this path publishes directly.
    if (row) assertOwnsListing(input.user, row.sellerId);
    if (row && !row.submittedAt) await assertListingQuota(input.user);
    if (
      row &&
      row.status === ListingStatus.DRAFT &&
      row.category.code !== "REAL_ESTATE" &&
      !(await isAdApprovalRequired())
    ) {
      const submitted = submissionFields(false, new Date());
      await repo.updateListing(input.listingId, {
        status: submitted.status,
        submittedAt: submitted.submittedAt,
        approvedAt: submitted.approvedAt,
        expiresAt: submitted.expiresAt,
      });
      const fresh = await repo.findListingById(input.listingId);
      if (fresh) {
        const { notifyListingEvent } =
          await import("@/modules/notifications/events");
        await notifyListingEvent({
          sellerId: fresh.sellerId,
          listingId: fresh.id,
          slug: fresh.slug,
          title: fresh.title,
          status: "ACTIVE",
          cycleAt: fresh.approvedAt,
        }).catch((err) => console.error("listing notification", err));
      }
      return toPublicDto(fresh!);
    }
  }

  return transitionListing({
    listingId: input.listingId,
    to: map[input.action],
    actor: "user",
    user: input.user,
  });
}

export async function getWizardCatalog(category: keyof typeof CATEGORY_CODE_TO_ENUM) {
  const makes = await repo.listMakesWithModels(category);
  return makes.map((m) => ({
    id: m.id,
    nameEn: m.nameEn,
    models: m.models.map((model) => ({
      id: model.id,
      nameEn: model.nameEn,
      trims: model.trims.map((t) => ({ id: t.id, nameEn: t.nameEn })),
    })),
  }));
}

export async function getCitiesForEmirateCode(code: string) {
  const emirate = await repo.findEmirateByCode(code);
  if (!emirate) return [];
  return repo.listCitiesByEmirate(emirate.id);
}

export async function resolveOwnedListing(
  user: SessionUser,
  idOrSlug: string,
) {
  const row =
    (await repo.findListingById(idOrSlug)) ?? (await repo.findBySlug(idOrSlug));
  if (!row) throw new Error("NOT_FOUND");
  // Used by photo upload/delete: owner only (see assertOwnsListing).
  assertOwnsListing(user, row.sellerId);
  return row;
}

/**
 * Statuses a seller can open in the editor (the wizard). Live, paused and
 * pending ads are included so a mistake can be fixed; updateSellerListing
 * sends a live or paused ad back to a moderator when the title, description
 * or video changes, and a pending ad simply stays in the queue.
 */
export const EDITABLE_IN_WIZARD: ListingStatus[] = [
  ListingStatus.DRAFT,
  ListingStatus.PENDING,
  ListingStatus.REJECTED,
  ListingStatus.ACTIVE,
  ListingStatus.PAUSED,
];

/** An ad in the wizard's own field format, so it can be edited and resubmitted. */
export type EditableListing = {
  id: string;
  status: ListingStatus;
  rejectionReason: string | null;
  category: VehicleCategoryCode;
  makeId: string;
  modelId: string;
  trimId: string;
  customMake: string;
  customModel: string;
  year: string;
  mileageKm: string;
  transmission: string;
  fuelType: string;
  regionalSpec: string;
  condition: string;
  motoType: string;
  boatType: string;
  plateEmirate: string;
  plateCode: string;
  plateNumber: string;
  plateType: string;
  mobileNumber: string;
  mobileOperator: string;
  mobilePlan: string;
  mobileClass: string;
  mobileOwnership: boolean;
  /** Real-estate specs exactly as stored ({} for other categories). */
  propertySpecs: Record<string, string | number | boolean>;
  title: string;
  description: string;
  price: string;
  negotiable: boolean;
  country: string;
  emirateCode: string;
  cityId: string;
  /** E.164 contact number, e.g. +971501234567 ("" when none). */
  contactPhone: string;
  videoUrl: string;
  images: { id: string; url: string }[];
  /**
   * Spec fields the wizard has no input for (colour, body type, warranty…,
   * e.g. from imported ads). Sent back unchanged on save so editing never
   * drops them, as long as the category stays the same.
   */
  extraSpecs: Record<string, string | number | boolean>;
};

/** Spec keys the wizard edits itself; everything else is carried through. */
const WIZARD_SPEC_KEYS = new Set([
  "transmission",
  "fuelType",
  "regionalSpec",
  "condition",
  "motorcycleType",
  "boatType",
  "plateEmirate",
  "plateCode",
  "plateNumber",
  "plateType",
  "plateDigits",
  ...MOBILE_SPEC_KEYS,
  ...PROPERTY_SPEC_KEYS,
]);

export function extraSpecsOf(specs: Prisma.JsonValue) {
  const out: Record<string, string | number | boolean> = {};
  if (!specs || typeof specs !== "object" || Array.isArray(specs)) return out;
  for (const [key, value] of Object.entries(specs)) {
    if (WIZARD_SPEC_KEYS.has(key)) continue;
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    )
      out[key] = value;
  }
  return out;
}

function propertySpecsOf(specs: Prisma.JsonValue) {
  const out: Record<string, string | number | boolean> = {};
  if (!specs || typeof specs !== "object" || Array.isArray(specs)) return out;
  for (const key of PROPERTY_SPEC_KEYS) {
    const value = (specs as Record<string, unknown>)[key];
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    )
      out[key] = value;
  }
  return out;
}

function specString(specs: Prisma.JsonValue, key: string, fallback: string) {
  const s = (specs ?? {}) as Record<string, unknown>;
  const v = s[key];
  return typeof v === "string" && v ? v.toLowerCase() : fallback;
}

/**
 * Loads the seller's own ad for the editor (draft, rejected, live or paused). Owner only:
 * staff moderate through the admin actions, they do not edit ads.
 */
export async function getEditableListing(
  user: SessionUser,
  listingId: string,
): Promise<EditableListing> {
  const row = await repo.findListingById(listingId);
  if (!row) throw new Error("NOT_FOUND");
  assertOwnsListing(user, row.sellerId);
  if (!EDITABLE_IN_WIZARD.includes(row.status)) throw new Error("NOT_EDITABLE");

  const category = CATEGORY_ENUM_TO_CODE[row.category.code];
  const specs = row.specs;
  const plate =
    category === "plates"
      ? readPlateSpecs((specs ?? {}) as Record<string, unknown>)
      : null;
  const mobile =
    category === "mobile-numbers"
      ? readMobileSpecs(
          (specs ?? {}) as Record<string, unknown>,
          row.countryCode as GccCode,
        )
      : null;
  return {
    id: row.id,
    status: row.status,
    rejectionReason: row.rejectionReason,
    category,
    // A typed make/model is shown as "Other" with the text filled in.
    makeId: row.customMake ? "__other__" : (row.makeId ?? ""),
    modelId:
      row.customModel && !row.customMake ? "__other__" : (row.modelId ?? ""),
    trimId: row.trimId ?? "",
    customMake: row.customMake ?? "",
    customModel: row.customModel ?? "",
    year: row.year != null ? String(row.year) : "",
    mileageKm: row.mileageKm != null ? String(row.mileageKm) : "",
    transmission: specString(specs, "transmission", "automatic"),
    fuelType: specString(specs, "fuelType", "petrol"),
    regionalSpec: specString(specs, "regionalSpec", "gcc"),
    condition: specString(specs, "condition", "used"),
    motoType: specString(specs, "motorcycleType", "cruiser"),
    boatType: specString(specs, "boatType", "yacht"),
    plateEmirate: plate?.emirate ?? "DXB",
    plateCode: plate?.code ?? "",
    plateNumber: plate?.number ?? "",
    plateType: plate?.type ?? "private",
    mobileNumber: mobile?.number ?? "",
    mobileOperator: mobile?.operator ?? "",
    mobilePlan: mobile?.plan ?? "prepaid",
    mobileClass: mobile?.numberClass ?? "regular",
    // Declared when the ad was last saved.
    mobileOwnership: !!mobile,
    propertySpecs:
      category === "property" ? propertySpecsOf(specs) : {},
    title: row.title,
    description: row.description,
    price: String(row.price),
    negotiable: row.negotiable,
    country: row.countryCode,
    emirateCode: row.emirate.code,
    cityId: row.cityId,
    contactPhone: row.contactPhone ?? "",
    videoUrl: row.video?.originalUrl ?? "",
    images: row.images.map((image) => ({
      id: image.id,
      url: publicUrlForKey(image.objectKey),
    })),
    extraSpecs: extraSpecsOf(specs),
  };
}
