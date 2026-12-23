/** Public DTOs + query types shared by UI, API and services. */

import type { CurrencyCode, GccCode } from "@/lib/gcc";
import type { MobileDetails } from "./mobile-numbers";
import type { PropertyDetails } from "./property";

/** First-level region code of any GCC country (RUH, KWC, DXB…). */
export type RegionCode = string;

/** UAE emirate codes (number plates are issued per emirate). */
export type EmirateCode = "AUH" | "DXB" | "SHJ" | "AJM" | "UAQ" | "RAK" | "FUJ";
export type VehicleCategoryCode =
  | "cars"
  | "motorcycles"
  | "boats"
  | "plates"
  | "property"
  | "mobile-numbers";

/** Every marketplace category, in menu order. The code doubles as the URL path. */
export const ALL_CATEGORY_CODES: readonly VehicleCategoryCode[] = [
  "cars",
  "motorcycles",
  "boats",
  "plates",
  "property",
  "mobile-numbers",
];

export type ListingSellerDto = {
  name: string;
  type: "individual" | "dealer";
  since: number;
  verified: boolean;
  phone: string;
  whatsapp: string;
  dealerName?: string;
};

/** Card + detail shape used by the public UI (replaces MockListing). */
export type ListingPublicDto = {
  id: string;
  slug: string;
  category: VehicleCategoryCode;
  title: string;
  /** Times the ad page was opened by visitors (owner and bots excluded). */
  views: number;
  /** What the seller typed: whole units of `currency`. Show this to people. */
  price: number;
  currency: CurrencyCode;
  /** AED equivalent, for comparing across countries only. */
  priceAed: number;
  country: GccCode;
  negotiable?: boolean;
  year: number;
  mileageKm: number | null;
  make: string;
  model: string;
  trim?: string;
  /** Region code (the value used in ?emirate=). */
  emirate: RegionCode;
  regionEn: string;
  regionAr: string;
  city: string;
  /** Arabic city name, shown on Arabic pages. */
  cityAr: string;
  condition: "new" | "used";
  description: string;
    photoCount: number;
    photos: string[];
  videoUrl?: string;
  featured?: boolean;
  urgent?: boolean;
  /** The seller marked the ad sold (or rented, for a rental). */
  sold?: boolean;
  premium?: boolean;
  createdAt: string;
  transmission?: "automatic" | "manual";
  fuelType?: "petrol" | "diesel" | "hybrid" | "electric";
  regionalSpec?: "gcc" | "american" | "european" | "japanese";
  bodyType?: string;
  colour?: string;
  warranty?: boolean;
  engineCc?: number;
  motoType?: "sport" | "cruiser" | "touring" | "adventure" | "scooter";
  boatType?: "yacht" | "fishing" | "speedboat" | "jetski" | "sailboat";
  lengthFt?: number;
  engineHours?: number;
  engineType?: string;
  /** Number plates only. */
  plateEmirate?: EmirateCode;
  plateCode?: string;
  plateNumber?: string;
  plateType?: "private" | "motorcycle" | "classic";
  /** Mobile numbers only. */
  mobile?: MobileDetails;
  /** Real estate only. */
  property?: PropertyDetails;
  seller: ListingSellerDto;
};

export type ListingSort =
  | "newest"
  | "priceAsc"
  | "priceDesc"
  | "mileageAsc"
  | "yearDesc";

export type ListingQuery = {
  category: VehicleCategoryCode;
  keyword?: string;
  make?: string;
  /** Only meaningful together with `make`. */
  model?: string;
  priceMin?: number;
  priceMax?: number;
  yearMin?: number;
  yearMax?: number;
  mileageMax?: number;
  /** Browse one country (undefined = all of the GCC). */
  country?: GccCode;
  /** Currency that priceMin/priceMax are typed in: the country's own, or AED for all of the GCC. */
  currency: CurrencyCode;
  emirate?: string;
  condition?: "new" | "used";
  sellerType?: "individual" | "dealer";
  transmission?: string;
  fuelType?: string;
  regionalSpec?: string;
  motoType?: string;
  boatType?: string;
  plateEmirate?: string;
  plateType?: string;
  plateDigits?: string;
  plateCode?: string;
  /** Mobile numbers: digits the number contains / ends with (no leading 0). */
  numberContains?: string;
  numberEnds?: string;
  operator?: string;
  numberPrefix?: string;
  mobilePlan?: string;
  numberClass?: string;
  pattern?: string;
  /** Real estate: sale or rent. */
  purpose?: string;
  propertyType?: string;
  /** Exact bedroom count; "0" is a studio and "7" means 7 or more. */
  beds?: string;
  /** Minimum bathrooms. */
  bathsMin?: number;
  /** Built-up area, typed in the browsed country's unit (sqft in the UAE, sqm elsewhere). */
  areaMin?: number;
  areaMax?: number;
  furnishing?: string;
  completion?: string;
  rentFrequency?: string;
  /** Amenities that must all be present. */
  amenities?: string[];
  sort: ListingSort;
  page: number;
};

export type SearchParamsInput = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 9;

export const CATEGORY_CODE_TO_ENUM = {
  cars: "CARS",
  motorcycles: "MOTORCYCLES",
  boats: "BOATS",
  plates: "PLATES",
  property: "REAL_ESTATE",
  "mobile-numbers": "MOBILE_NUMBERS",
} as const;

export const CATEGORY_ENUM_TO_CODE = {
  CARS: "cars",
  MOTORCYCLES: "motorcycles",
  BOATS: "boats",
  PLATES: "plates",
  REAL_ESTATE: "property",
  MOBILE_NUMBERS: "mobile-numbers",
} as const;
