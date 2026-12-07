/**
 * Real-estate helpers shared by the wizard, validation, mapping and filters.
 *
 * A property ad has no make, model or mileage. Its details live in
 * `Listing.specs` under these keys (all optional unless noted):
 *
 *   propertyPurpose   sale | rent                               (required)
 *   propertyType      apartment | villa | … (PROPERTY_TYPES)    (required)
 *   bedrooms          0–20, 0 = studio                          (homes)
 *   bathrooms         0–20                                      (homes)
 *   areaValue         built-up area as typed, in `areaUnit`     (required)
 *   areaUnit          sqft | sqm (UAE ads in sqft, the rest of the GCC in sqm)
 *   areaSqm           areaValue in square metres, for filters   (derived)
 *   plotValue/plotSqm plot size for villas, townhouses and land
 *   furnishing        furnished | semi_furnished | unfurnished
 *   completionStatus  ready | off_plan                          (sale only)
 *   handoverYear      year an off-plan unit is handed over
 *   paymentPlan       e.g. "60/40" or "1% monthly"              (off-plan)
 *   developer         developer name
 *   ownership         freehold | leasehold | gcc_nationals | citizens_only (sale)
 *   rentFrequency     yearly | monthly | weekly | daily          (rent only)
 *   cheques           1 | 2 | 3 | 4 | 6 | 12                     (yearly rent)
 *   securityDeposit   whole units of the ad's currency           (rent)
 *   billsIncluded     true when water/electricity are included (rent)
 *   parkingSpaces     0–50
 *   floorLevel        floor of the unit (0 = ground)
 *   totalFloors       floors in the building
 *   permitNumber      advertising permit / licence number (country rules below)
 *   brokerBrn         broker's RERA licence number          (required in the UAE)
 *   companyName       real estate company name              (required in the UAE)
 *   companyOrn        company's ORN licence number          (required in the UAE)
 *   amenity_<key>     true for each amenity in PROPERTY_AMENITIES
 *
 * Booleans per amenity (instead of one list) let the search filter on a
 * single amenity with an exact JSON match.
 */

import type { GccCode } from "@/lib/gcc";

export const PROPERTY_PURPOSES = ["sale", "rent"] as const;
export type PropertyPurpose = (typeof PROPERTY_PURPOSES)[number];

/** Homes: bedrooms, bathrooms and furnishing apply. */
export const RESIDENTIAL_TYPES = [
  "apartment",
  "villa",
  "townhouse",
  "penthouse",
  "duplex",
  "hotel_apartment",
  "floor",
] as const;
export const COMMERCIAL_TYPES = [
  "office",
  "shop",
  "showroom",
  "warehouse",
  "building",
  "labour_camp",
] as const;
export const LAND_TYPES = ["land", "farm"] as const;
/** Chalets and istirahas: weekend and holiday places common across the Gulf. */
export const LEISURE_TYPES = ["chalet", "rest_house"] as const;

export const PROPERTY_TYPES = [
  ...RESIDENTIAL_TYPES,
  ...COMMERCIAL_TYPES,
  ...LAND_TYPES,
  ...LEISURE_TYPES,
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_TYPE_GROUPS = {
  residential: RESIDENTIAL_TYPES,
  commercial: COMMERCIAL_TYPES,
  land: LAND_TYPES,
  leisure: LEISURE_TYPES,
} as const;
export type PropertyTypeGroup = keyof typeof PROPERTY_TYPE_GROUPS;

export const FURNISHINGS = ["furnished", "semi_furnished", "unfurnished"] as const;
export type Furnishing = (typeof FURNISHINGS)[number];

export const COMPLETION_STATUSES = ["ready", "off_plan"] as const;
export type CompletionStatus = (typeof COMPLETION_STATUSES)[number];

export const OWNERSHIP_TYPES = [
  "freehold",
  "leasehold",
  "gcc_nationals",
  "citizens_only",
] as const;
export type Ownership = (typeof OWNERSHIP_TYPES)[number];

export const RENT_FREQUENCIES = ["yearly", "monthly", "weekly", "daily"] as const;
export type RentFrequency = (typeof RENT_FREQUENCIES)[number];

/** Post-dated cheques a yearly rent is split into (a Gulf rental norm). */
export const CHEQUE_OPTIONS = [1, 2, 3, 4, 6, 12] as const;

export const AREA_UNITS = ["sqft", "sqm"] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];
export const SQFT_PER_SQM = 10.7639;

/** Bedroom choices in filters: "0" is a studio, "7" means 7 or more. */
export const BEDROOM_FILTERS = ["0", "1", "2", "3", "4", "5", "6", "7"] as const;
export const BATHROOM_FILTERS = ["1", "2", "3", "4", "5"] as const;

export const PROPERTY_AMENITIES = [
  "maidRoom",
  "driverRoom",
  "majlis",
  "balcony",
  "privatePool",
  "sharedPool",
  "privateGarden",
  "gym",
  "centralAc",
  "builtInWardrobes",
  "kitchenAppliances",
  "coveredParking",
  "security",
  "elevator",
  "study",
  "laundryRoom",
  "storageRoom",
  "roofTerrace",
  "basement",
  "kidsPlayArea",
  "seaView",
  "beachAccess",
  "petsAllowed",
] as const;
export type PropertyAmenity = (typeof PROPERTY_AMENITIES)[number];

export const amenitySpecKey = (a: PropertyAmenity) => `amenity_${a}` as const;

/** Square feet in the UAE (how its market quotes sizes), square metres elsewhere. */
export function areaUnitFor(country: GccCode | string | undefined): AreaUnit {
  return country === "AE" ? "sqft" : "sqm";
}

export function toSqm(value: number, unit: AreaUnit): number {
  const sqm = unit === "sqft" ? value / SQFT_PER_SQM : value;
  return Math.round(sqm * 100) / 100;
}

export function fromSqm(sqm: number, unit: AreaUnit): number {
  return Math.round(unit === "sqft" ? sqm * SQFT_PER_SQM : sqm);
}

/**
 * The advertising permit each country's regulator asks property ads to show.
 * The key is used for the label and hint in translations (`property.permit.*`).
 *   AE  Dubai DLD/RERA Trakheesi permit, Abu Dhabi ADREC/DARI permit
 *   SA  REGA advertising licence (رخصة الإعلان العقاري) and FAL licence
 *   BH  RERA (Real Estate Regulatory Authority) licence
 *   QA  Real estate broker licence (Ministry of Justice / Aqarat)
 *   KW  Ministry of Commerce brokerage licence
 *   OM  Ministry of Housing broker licence
 */
export function permitKeyFor(country: GccCode | string): GccCode {
  return (["AE", "SA", "BH", "QA", "KW", "OM"] as const).includes(
    country as GccCode,
  )
    ? (country as GccCode)
    : "AE";
}

export const PERMIT_RE = /^[A-Za-z0-9][A-Za-z0-9 /-]{2,39}$/;
/** Broker (BRN) and company (ORN) licence numbers: letters, digits and dashes. */
export const LICENCE_RE = /^[A-Za-z0-9][A-Za-z0-9-]{2,19}$/;
export const COMPANY_NAME_MAX = 80;

/** The seven emirates. Property ads there carry a full broker declaration. */
export const UAE_EMIRATE_CODES = [
  "AUH",
  "DXB",
  "SHJ",
  "AJM",
  "UAQ",
  "RAK",
  "FUJ",
] as const;

export function isUaeEmirate(code: string | undefined | null): boolean {
  return (UAE_EMIRATE_CODES as readonly string[]).includes(code ?? "");
}

/**
 * Which regulator's permit an ad needs, by emirate: Dubai (DLD / RERA
 * Trakheesi), Abu Dhabi (ADREC), any other emirate (its own advertising
 * permit). Used for the label shown on the form and on the ad.
 */
export function permitAuthorityFor(
  emirateCode: string | undefined | null,
): "DXB" | "AUH" | "other" {
  return emirateCode === "DXB" || emirateCode === "AUH" ? emirateCode : "other";
}
export const PAYMENT_PLAN_MAX = 60;
export const DEVELOPER_MAX = 60;

export function propertyTypeGroup(type: PropertyType): PropertyTypeGroup {
  for (const [group, types] of Object.entries(PROPERTY_TYPE_GROUPS)) {
    if ((types as readonly string[]).includes(type)) {
      return group as PropertyTypeGroup;
    }
  }
  return "residential";
}

/** Bedrooms and bathrooms apply to homes and leisure places. */
export function hasRooms(type: PropertyType): boolean {
  const g = propertyTypeGroup(type);
  return g === "residential" || g === "leisure";
}

/** Furnishing applies to homes, leisure places and offices. */
export function hasFurnishing(type: PropertyType): boolean {
  return hasRooms(type) || type === "office";
}

/** A floor number makes sense for units inside a building. */
export function hasFloorLevel(type: PropertyType): boolean {
  return (
    [
      "apartment",
      "penthouse",
      "duplex",
      "hotel_apartment",
      "floor",
      "office",
      "shop",
    ] as const
  ).includes(type as "apartment");
}

/** A plot size is quoted for houses and land. */
export function hasPlot(type: PropertyType): boolean {
  return (
    ["villa", "townhouse", "building", "land", "farm", "chalet", "rest_house", "warehouse", "labour_camp"] as const
  ).includes(type as "villa");
}

export function isPropertyPurpose(v: unknown): v is PropertyPurpose {
  return typeof v === "string" && (PROPERTY_PURPOSES as readonly string[]).includes(v);
}
export function isPropertyType(v: unknown): v is PropertyType {
  return typeof v === "string" && (PROPERTY_TYPES as readonly string[]).includes(v);
}
function oneOf<T extends string>(list: readonly T[], v: unknown): T | undefined {
  return typeof v === "string" && (list as readonly string[]).includes(v)
    ? (v as T)
    : undefined;
}
function intIn(v: unknown, min: number, max: number): number | undefined {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max
    ? n
    : undefined;
}
function text(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().replace(/\s+/g, " ");
  return s ? s.slice(0, max) : undefined;
}

export type PropertyDetails = {
  purpose: PropertyPurpose;
  type: PropertyType;
  bedrooms?: number;
  bathrooms?: number;
  areaValue: number;
  areaUnit: AreaUnit;
  areaSqm: number;
  plotValue?: number;
  plotSqm?: number;
  furnishing?: Furnishing;
  completionStatus?: CompletionStatus;
  handoverYear?: number;
  paymentPlan?: string;
  developer?: string;
  ownership?: Ownership;
  rentFrequency?: RentFrequency;
  cheques?: number;
  securityDeposit?: number;
  billsIncluded?: boolean;
  parkingSpaces?: number;
  floorLevel?: number;
  totalFloors?: number;
  permitNumber?: string;
  /** Broker's RERA licence number (BRN). */
  brokerBrn?: string;
  /** Real estate company name and its ORN licence number. */
  companyName?: string;
  companyOrn?: string;
  amenities: PropertyAmenity[];
};

export type PropertyIssue =
  | "purpose"
  | "type"
  | "area"
  | "bedrooms"
  | "bathrooms"
  | "handoverYear"
  | "permitNumber"
  | "brokerBrn"
  | "companyName"
  | "companyOrn";

const MAX_AREA = 50_000_000; // a large farm in sqft still fits

/**
 * Reads property details out of raw specs, keeping only what applies to the
 * ad's purpose and type (a rental never carries an off-plan payment plan, land
 * never has bedrooms). Returns the first problem when a required part is
 * missing or invalid.
 */
export function parsePropertySpecs(
  specs: Record<string, unknown>,
  /** Strict = a seller is saving: an off-plan handover must be in the future. */
  opts: {
    strict?: boolean;
    currentYear?: number;
    /** UAE ads: permit, BRN, company name and ORN must all be filled in. */
    requireDeclaration?: boolean;
  } = {},
): { ok: true; value: PropertyDetails } | { ok: false; issue: PropertyIssue } {
  const purpose = specs.propertyPurpose;
  if (!isPropertyPurpose(purpose)) return { ok: false, issue: "purpose" };
  const type = specs.propertyType;
  if (!isPropertyType(type)) return { ok: false, issue: "type" };

  const areaUnit = oneOf(AREA_UNITS, specs.areaUnit) ?? "sqm";
  const areaValue = intIn(specs.areaValue, 1, MAX_AREA);
  if (areaValue == null) return { ok: false, issue: "area" };

  const out: PropertyDetails = {
    purpose,
    type,
    areaValue,
    areaUnit,
    areaSqm: toSqm(areaValue, areaUnit),
    amenities: [],
  };

  if (hasRooms(type)) {
    const bedrooms = intIn(specs.bedrooms, 0, 20);
    if (specs.bedrooms !== undefined && specs.bedrooms !== "" && bedrooms == null) {
      return { ok: false, issue: "bedrooms" };
    }
    // Villas, townhouses and leisure places always have at least one bedroom
    // field filled in by the wizard; a missing value is allowed for old data.
    if (bedrooms != null) out.bedrooms = bedrooms;
    const bathrooms = intIn(specs.bathrooms, 0, 20);
    if (specs.bathrooms !== undefined && specs.bathrooms !== "" && bathrooms == null) {
      return { ok: false, issue: "bathrooms" };
    }
    if (bathrooms != null) out.bathrooms = bathrooms;
  }
  if (hasFurnishing(type)) {
    out.furnishing = oneOf(FURNISHINGS, specs.furnishing);
  }
  if (hasPlot(type)) {
    const plotValue = intIn(specs.plotValue, 1, MAX_AREA);
    if (plotValue != null) {
      out.plotValue = plotValue;
      out.plotSqm = toSqm(plotValue, areaUnit);
    }
  }
  if (hasFloorLevel(type)) {
    out.floorLevel = intIn(specs.floorLevel, -5, 200);
  }
  out.totalFloors = intIn(specs.totalFloors, 1, 200);
  out.parkingSpaces = intIn(specs.parkingSpaces, 0, 50);

  if (purpose === "sale") {
    out.completionStatus = oneOf(COMPLETION_STATUSES, specs.completionStatus) ?? "ready";
    out.ownership = oneOf(OWNERSHIP_TYPES, specs.ownership);
    if (out.completionStatus === "off_plan") {
      const year = opts.currentYear ?? new Date().getFullYear();
      const handoverYear = opts.strict
        ? intIn(specs.handoverYear, year - 1, year + 15)
        : intIn(specs.handoverYear, 1990, 2100);
      if (specs.handoverYear !== undefined && specs.handoverYear !== "" && handoverYear == null) {
        return { ok: false, issue: "handoverYear" };
      }
      out.handoverYear = handoverYear;
      out.paymentPlan = text(specs.paymentPlan, PAYMENT_PLAN_MAX);
    }
  } else {
    out.rentFrequency = oneOf(RENT_FREQUENCIES, specs.rentFrequency) ?? "yearly";
    if (out.rentFrequency === "yearly") {
      const cheques = intIn(specs.cheques, 1, 12);
      out.cheques = (CHEQUE_OPTIONS as readonly number[]).includes(cheques ?? -1)
        ? cheques
        : undefined;
    }
    out.securityDeposit = intIn(specs.securityDeposit, 0, 100_000_000);
    if (typeof specs.billsIncluded === "boolean") out.billsIncluded = specs.billsIncluded;
  }

  out.developer = text(specs.developer, DEVELOPER_MAX);

  const need = opts.requireDeclaration === true;
  const permit = text(specs.permitNumber, 40);
  if (permit !== undefined) {
    if (!PERMIT_RE.test(permit)) return { ok: false, issue: "permitNumber" };
    out.permitNumber = permit;
  } else if (need) {
    return { ok: false, issue: "permitNumber" };
  }

  // Broker and company declaration (RERA BRN, company name, ORN).
  const brn = text(specs.brokerBrn, 20);
  if (brn !== undefined) {
    if (!LICENCE_RE.test(brn)) return { ok: false, issue: "brokerBrn" };
    out.brokerBrn = brn;
  } else if (need) {
    return { ok: false, issue: "brokerBrn" };
  }
  const company = text(specs.companyName, COMPANY_NAME_MAX);
  if (company !== undefined && company.length >= 2) {
    out.companyName = company;
  } else if (need) {
    return { ok: false, issue: "companyName" };
  }
  const orn = text(specs.companyOrn, 20);
  if (orn !== undefined) {
    if (!LICENCE_RE.test(orn)) return { ok: false, issue: "companyOrn" };
    out.companyOrn = orn;
  } else if (need) {
    return { ok: false, issue: "companyOrn" };
  }

  out.amenities = PROPERTY_AMENITIES.filter(
    (a) => specs[amenitySpecKey(a)] === true,
  );

  return { ok: true, value: out };
}

/** Property details for display; null when the stored specs are not a valid property. */
export function readPropertySpecs(
  specs: Record<string, unknown>,
): PropertyDetails | null {
  const r = parsePropertySpecs(specs);
  return r.ok ? r.value : null;
}

/** The flat specs object stored on the listing (undefined values dropped). */
export function propertyToSpecs(
  p: PropertyDetails,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {
    propertyPurpose: p.purpose,
    propertyType: p.type,
    areaValue: p.areaValue,
    areaUnit: p.areaUnit,
    areaSqm: p.areaSqm,
  };
  const optional = {
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    plotValue: p.plotValue,
    plotSqm: p.plotSqm,
    furnishing: p.furnishing,
    completionStatus: p.completionStatus,
    handoverYear: p.handoverYear,
    paymentPlan: p.paymentPlan,
    developer: p.developer,
    ownership: p.ownership,
    rentFrequency: p.rentFrequency,
    cheques: p.cheques,
    securityDeposit: p.securityDeposit,
    billsIncluded: p.billsIncluded,
    parkingSpaces: p.parkingSpaces,
    floorLevel: p.floorLevel,
    totalFloors: p.totalFloors,
    permitNumber: p.permitNumber,
    brokerBrn: p.brokerBrn,
    companyName: p.companyName,
    companyOrn: p.companyOrn,
  };
  for (const [k, v] of Object.entries(optional)) {
    if (v !== undefined) out[k] = v;
  }
  for (const a of p.amenities) out[amenitySpecKey(a)] = true;
  return out;
}

/** Every spec key a property ad may carry (the wizard owns all of them). */
export const PROPERTY_SPEC_KEYS: readonly string[] = [
  "propertyPurpose",
  "propertyType",
  "bedrooms",
  "bathrooms",
  "areaValue",
  "areaUnit",
  "areaSqm",
  "plotValue",
  "plotSqm",
  "furnishing",
  "completionStatus",
  "handoverYear",
  "paymentPlan",
  "developer",
  "ownership",
  "rentFrequency",
  "cheques",
  "securityDeposit",
  "billsIncluded",
  "parkingSpaces",
  "floorLevel",
  "totalFloors",
  "permitNumber",
  "brokerBrn",
  "companyName",
  "companyOrn",
  ...PROPERTY_AMENITIES.map(amenitySpecKey),
];
