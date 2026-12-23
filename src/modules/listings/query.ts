import { gccByCode, type GccCode } from "@/lib/gcc";
import {
  ALL_MOBILE_PREFIXES,
  MOBILE_CLASSES,
  MOBILE_OPERATOR_CODES,
  MOBILE_PATTERNS,
  MOBILE_PLANS,
  mobileSearchDigits,
} from "./mobile-numbers";
import { PLATE_CODE_RE, PLATE_DIGIT_COUNTS, PLATE_EMIRATES, PLATE_TYPES } from "./plates";
import {
  BEDROOM_FILTERS,
  COMPLETION_STATUSES,
  FURNISHINGS,
  PROPERTY_AMENITIES,
  PROPERTY_PURPOSES,
  PROPERTY_TYPES,
  RENT_FREQUENCIES,
} from "./property";
import {
  type ListingQuery,
  type ListingSort,
  type SearchParamsInput,
  type VehicleCategoryCode,
} from "./types";

const SORTS: ListingSort[] = [
  "newest",
  "priceAsc",
  "priceDesc",
  "mileageAsc",
  "yearDesc",
];

function str(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() !== "" ? s.trim() : undefined;
}

function num(v: string | string[] | undefined): number | undefined {
  const s = str(v);
  if (!s) return undefined;
  const n = Number(s);
  // Database columns are 32-bit integers, so drop fractions and out-of-range
  // values instead of letting Prisma throw a 500.
  if (!Number.isFinite(n)) return undefined;
  const i = Math.trunc(n);
  return Math.abs(i) <= 2_147_483_647 ? i : undefined;
}

/** A min above the max is almost always a typo, so swap rather than return nothing. */
function ordered(
  min: number | undefined,
  max: number | undefined,
): [number | undefined, number | undefined] {
  return min != null && max != null && min > max ? [max, min] : [min, max];
}

/**
 * ?country=SA browses Saudi ads, ?country=all browses the whole GCC, and a
 * missing or unknown value falls back to the visitor's saved country.
 */
export function parseCountry(
  raw: string | string[] | undefined,
  fallback?: GccCode,
): GccCode | undefined {
  const v = str(raw)?.toLowerCase();
  if (v === "all") return undefined;
  const country = gccByCode(v);
  return country ? country.code : fallback;
}

function pick<T extends string>(
  list: readonly T[],
  v: string | undefined,
): T | undefined {
  return v && (list as readonly string[]).includes(v) ? (v as T) : undefined;
}

/** Real-estate filters; empty for every other category. */
function parsePropertyFilters(searchParams: SearchParamsInput) {
  const purpose = pick(PROPERTY_PURPOSES, str(searchParams.purpose)?.toLowerCase());
  const [areaMin, areaMax] = ordered(
    num(searchParams.areaMin),
    num(searchParams.areaMax),
  );
  const bathsMin = num(searchParams.bathsMin);
  const amenities = (str(searchParams.amenities) ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter((a): a is (typeof PROPERTY_AMENITIES)[number] =>
      (PROPERTY_AMENITIES as readonly string[]).includes(a),
    );
  return {
    purpose,
    propertyType: pick(PROPERTY_TYPES, str(searchParams.propertyType)),
    beds: pick(BEDROOM_FILTERS, str(searchParams.beds)),
    bathsMin: bathsMin != null && bathsMin > 0 && bathsMin <= 20 ? bathsMin : undefined,
    areaMin: areaMin != null && areaMin > 0 ? areaMin : undefined,
    areaMax: areaMax != null && areaMax > 0 ? areaMax : undefined,
    furnishing: pick(FURNISHINGS, str(searchParams.furnishing)),
    // Off-plan only exists for sales; rent frequency only for rentals.
    completion:
      purpose === "rent"
        ? undefined
        : pick(COMPLETION_STATUSES, str(searchParams.completion)),
    rentFrequency:
      purpose === "sale"
        ? undefined
        : pick(RENT_FREQUENCIES, str(searchParams.rentFrequency)),
    amenities: amenities.length ? [...new Set(amenities)] : undefined,
  };
}

/** Digit searches: the stored number has no spaces, country code or leading 0. */
function digitsParam(v: string | string[] | undefined): string | undefined {
  return mobileSearchDigits(str(v) ?? "").slice(0, 9) || undefined;
}

/** Mobile-number filters; empty for every other category. */
function parseMobileFilters(searchParams: SearchParamsInput) {
  // "Ends with 0007" must keep its zeros, unlike a search from the start.
  const ends = str(searchParams.numberEnds)?.replace(/\D/g, "").slice(0, 9);
  return {
    numberContains: digitsParam(searchParams.numberContains),
    numberEnds: ends || undefined,
    operator: pick(MOBILE_OPERATOR_CODES, str(searchParams.operator)),
    numberPrefix: pick(ALL_MOBILE_PREFIXES, str(searchParams.numberPrefix)),
    mobilePlan: pick(MOBILE_PLANS, str(searchParams.mobilePlan)),
    numberClass: pick(MOBILE_CLASSES, str(searchParams.numberClass)),
    pattern: pick(MOBILE_PATTERNS, str(searchParams.pattern)),
  };
}

/** Parse raw URL search params into a typed query (invalid values dropped). */
export function parseListingQuery(
  searchParams: SearchParamsInput,
  category: VehicleCategoryCode,
  /** Country to browse when the URL does not say (the visitor's saved country). */
  defaultCountry?: GccCode,
): ListingQuery {
  const country = parseCountry(searchParams.country, defaultCountry);
  const rawSort = str(searchParams.sort) as ListingSort | undefined;
  const condition = str(searchParams.condition);
  const sellerType = str(searchParams.sellerType);
  const [priceMin, priceMax] = ordered(
    num(searchParams.priceMin),
    num(searchParams.priceMax),
  );
  const [yearMin, yearMax] = ordered(
    num(searchParams.yearMin),
    num(searchParams.yearMax),
  );
  const plateEmirate = str(searchParams.plateEmirate)?.toUpperCase();
  const plateType = str(searchParams.plateType)?.toLowerCase();
  const plateDigits = str(searchParams.plateDigits);
  const plateCode = str(searchParams.plateCode)?.toUpperCase();
  return {
    category,
    keyword: str(searchParams.keyword),
    make: str(searchParams.make),
    // A model belongs to a make, so it is ignored without one.
    model: str(searchParams.make) ? str(searchParams.model) : undefined,
    priceMin,
    priceMax,
    yearMin,
    yearMax,
    mileageMax: num(searchParams.mileageMax),
    country,
    // Prices are typed in the browsed country's currency, or AED when browsing the whole GCC.
    currency: country ? gccByCode(country)!.currency : "AED",
    emirate: str(searchParams.emirate),
    condition:
      condition === "new" || condition === "used" ? condition : undefined,
    sellerType:
      sellerType === "individual" || sellerType === "dealer"
        ? sellerType
        : undefined,
    transmission: str(searchParams.transmission),
    fuelType: str(searchParams.fuelType),
    regionalSpec: str(searchParams.regionalSpec),
    motoType: str(searchParams.motoType),
    boatType: str(searchParams.boatType),
    plateEmirate: (PLATE_EMIRATES as readonly string[]).includes(plateEmirate ?? "")
      ? plateEmirate
      : undefined,
    plateType: (PLATE_TYPES as readonly string[]).includes(plateType ?? "")
      ? plateType
      : undefined,
    plateDigits: (PLATE_DIGIT_COUNTS as readonly string[]).includes(plateDigits ?? "")
      ? plateDigits
      : undefined,
    plateCode: plateCode && PLATE_CODE_RE.test(plateCode) ? plateCode : undefined,
    ...(category === "property" ? parsePropertyFilters(searchParams) : {}),
    ...(category === "mobile-numbers" ? parseMobileFilters(searchParams) : {}),
    // Property, plates and mobile numbers have no mileage or model year to sort by.
    sort:
      rawSort &&
      SORTS.includes(rawSort) &&
      !(
        (category === "property" ||
          category === "plates" ||
          category === "mobile-numbers") &&
        (rawSort === "mileageAsc" || rawSort === "yearDesc")
      )
        ? rawSort
        : "newest",
    page: Math.max(1, num(searchParams.page) ?? 1),
  };
}

/** Build a query string merging current params with overrides (drops empties). */
export function buildQueryString(
  current: SearchParamsInput,
  overrides: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const v = str(value);
    if (v) params.set(key, v);
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined || value === "") params.delete(key);
    else params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}
