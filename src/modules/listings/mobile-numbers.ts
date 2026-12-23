/**
 * Mobile-number helpers shared by the wizard, validation, mapping and filters.
 *
 * A mobile-number ad stores its details in `Listing.specs`:
 *   mobileNumber     the number without country code or leading 0, e.g. "501237777"
 *   mobileOperator   eand | du | stc | ooredoo … (per country)
 *   mobilePlan       prepaid | postpaid
 *   mobileClass      diamond | platinum | gold | silver | regular (seller's claim)
 *   mobileOwnership  true: the seller declared the number is theirs to transfer
 *   mobilePrefix     derived, e.g. "50"
 *   mobileTriple / mobileQuad / mobileSequence / mobilePairs   derived patterns
 *
 * The country is the ad's own country (from its region), never stored twice.
 */
import { gccByCode, type GccCode } from "@/lib/gcc";

export const MOBILE_PLANS = ["prepaid", "postpaid"] as const;
export type MobilePlan = (typeof MOBILE_PLANS)[number];

export const MOBILE_CLASSES = [
  "diamond",
  "platinum",
  "gold",
  "silver",
  "regular",
] as const;
export type MobileClass = (typeof MOBILE_CLASSES)[number];

export const MOBILE_PATTERNS = ["triple", "quad", "sequence", "pairs"] as const;
export type MobilePattern = (typeof MOBILE_PATTERNS)[number];

/** Spec key that holds each derived pattern flag. */
export const PATTERN_SPEC_KEY: Record<MobilePattern, string> = {
  triple: "mobileTriple",
  quad: "mobileQuad",
  sequence: "mobileSequence",
  pairs: "mobilePairs",
};

export const MOBILE_OPERATORS = {
  eand: { en: "e& (Etisalat)", ar: "إي آند (اتصالات)" },
  du: { en: "du", ar: "دو" },
  virgin: { en: "Virgin Mobile", ar: "فيرجن موبايل" },
  stc: { en: "stc", ar: "إس تي سي" },
  mobily: { en: "Mobily", ar: "موبايلي" },
  zain: { en: "Zain", ar: "زين" },
  lebara: { en: "Lebara", ar: "ليبارا" },
  salam: { en: "Salam", ar: "سلام" },
  ooredoo: { en: "Ooredoo", ar: "أوريدو" },
  vodafone: { en: "Vodafone", ar: "فودافون" },
  batelco: { en: "Batelco", ar: "بتلكو" },
  omantel: { en: "Omantel", ar: "عمانتل" },
} as const;
export type MobileOperator = keyof typeof MOBILE_OPERATORS;

export const MOBILE_OPERATOR_CODES = Object.keys(
  MOBILE_OPERATORS,
) as MobileOperator[];

type CountryRules = {
  operators: MobileOperator[];
  /**
   * Digits a mobile number can start with. The operator is chosen separately
   * because numbers can move between networks and keep their prefix.
   */
  prefixes: string[];
};

export const MOBILE_RULES: Record<GccCode, CountryRules> = {
  AE: {
    operators: ["eand", "du", "virgin"],
    prefixes: ["50", "52", "54", "55", "56", "58"],
  },
  SA: {
    operators: ["stc", "mobily", "zain", "virgin", "lebara", "salam"],
    prefixes: ["50", "53", "54", "55", "56", "57", "58", "59"],
  },
  QA: { operators: ["ooredoo", "vodafone"], prefixes: ["3", "5", "6", "7"] },
  KW: { operators: ["zain", "ooredoo", "stc"], prefixes: ["4", "5", "6", "9"] },
  BH: { operators: ["batelco", "zain", "stc"], prefixes: ["3", "6"] },
  OM: { operators: ["omantel", "ooredoo", "vodafone"], prefixes: ["7", "9"] },
};

export const ALL_MOBILE_PREFIXES = [
  ...new Set(Object.values(MOBILE_RULES).flatMap((r) => r.prefixes)),
].sort();

/** The UAE and Saudi Arabia write mobiles with a leading 0 (050 123 4567). */
const TRUNK_ZERO: ReadonlySet<GccCode> = new Set(["AE", "SA"]);

export function operatorName(operator: MobileOperator, locale: string) {
  return MOBILE_OPERATORS[operator][locale.startsWith("ar") ? "ar" : "en"];
}

export function isMobileOperator(v: unknown): v is MobileOperator {
  return typeof v === "string" && Object.hasOwn(MOBILE_OPERATORS, v);
}

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

/** Western digits only: Arabic-Indic digits are converted, everything else dropped. */
export function toDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
}

/**
 * What the seller typed ("050 123 7777", "+971 50 123 7777") as the stored
 * form ("501237777"). Does not validate; see `isValidMobile`.
 */
export function normalizeMobileNumber(input: string, country: GccCode): string {
  const { dial, nationalLength } = gccByCode(country)!;
  let digits = toDigits(input);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith(dial) && digits.length > nationalLength) {
    digits = digits.slice(dial.length);
  }
  return digits.replace(/^0+/, "");
}

export function mobilePrefixOf(number: string, country: GccCode) {
  return MOBILE_RULES[country].prefixes.find((p) => number.startsWith(p));
}

export function isValidMobile(number: string, country: GccCode): boolean {
  return (
    /^\d+$/.test(number) &&
    number.length === gccByCode(country)!.nationalLength &&
    mobilePrefixOf(number, country) !== undefined
  );
}

/** "050 123 7777" in the UAE and Saudi Arabia, "3612 3456" elsewhere. */
export function formatMobile(number: string, country: GccCode): string {
  if (TRUNK_ZERO.has(country) && number.length === 9) {
    return `0${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5)}`;
  }
  return `${number.slice(0, 4)} ${number.slice(4)}`.trim();
}

export function formatMobileInternational(number: string, country: GccCode) {
  const spaced = formatMobile(number, country);
  return `+${gccByCode(country)!.dial} ${TRUNK_ZERO.has(country) ? spaced.slice(1) : spaced}`;
}

/** Four or more digits counting up or down, such as 1234 or 8765. */
function hasRun(digits: string): boolean {
  let up = 1;
  let down = 1;
  for (let i = 1; i < digits.length; i++) {
    const step = Number(digits[i]) - Number(digits[i - 1]);
    up = step === 1 ? up + 1 : 1;
    down = step === -1 ? down + 1 : 1;
    if (up >= 4 || down >= 4) return true;
  }
  return false;
}

/**
 * What makes a number memorable. In the UAE and Saudi Arabia the two-digit
 * network prefix is left out, so "055 5…" does not count as a repeat.
 */
export function mobilePatterns(
  number: string,
  country: GccCode,
): Record<MobilePattern, boolean> {
  const own = TRUNK_ZERO.has(country) ? number.slice(2) : number;
  const [a, b, c, d] = own.slice(-4);
  return {
    triple: /(\d)\1\1/.test(own),
    quad: /(\d)\1\1\1/.test(own),
    sequence: hasRun(own),
    // Ends in two pairs: 7788 or 7878.
    pairs:
      d !== undefined &&
      ((a === b && c === d && a !== c) || (a === c && b === d && a !== b)),
  };
}

export type MobileDetails = {
  number: string;
  operator: MobileOperator;
  plan: MobilePlan;
  numberClass: MobileClass;
};

/**
 * Pull the number's details out of raw specs; null when anything is missing or
 * does not belong to `country`.
 */
export function readMobileSpecs(
  specs: Record<string, unknown>,
  country: GccCode,
): MobileDetails | null {
  const { mobileNumber, mobileOperator, mobilePlan, mobileClass } = specs;
  if (
    !gccByCode(country) ||
    typeof mobileNumber !== "string" ||
    !isValidMobile(mobileNumber, country) ||
    !isMobileOperator(mobileOperator) ||
    !MOBILE_RULES[country].operators.includes(mobileOperator) ||
    !oneOf(MOBILE_PLANS, mobilePlan) ||
    !oneOf(MOBILE_CLASSES, mobileClass)
  ) {
    return null;
  }
  return {
    number: mobileNumber,
    operator: mobileOperator,
    plan: mobilePlan,
    numberClass: mobileClass,
  };
}

/** Everything stored for an ad, including the values the filters search on. */
export function mobileToSpecs(details: MobileDetails, country: GccCode) {
  const patterns = mobilePatterns(details.number, country);
  return {
    mobileNumber: details.number,
    mobileOperator: details.operator,
    mobilePlan: details.plan,
    mobileClass: details.numberClass,
    mobileOwnership: true,
    mobilePrefix: mobilePrefixOf(details.number, country)!,
    ...Object.fromEntries(
      MOBILE_PATTERNS.map((p) => [PATTERN_SPEC_KEY[p], patterns[p]]),
    ),
  };
}

export const MOBILE_SPEC_KEYS = [
  "mobileNumber",
  "mobileOperator",
  "mobilePlan",
  "mobileClass",
  "mobileOwnership",
  "mobilePrefix",
  ...Object.values(PATTERN_SPEC_KEY),
] as const;

/** A search for "050 123" or "+971 50" matches the stored form, which has no leading 0. */
export function mobileSearchDigits(input: string): string {
  return toDigits(input)
    .replace(/^(00)?(971|966|974|965|973|968)(?=\d{2})/, "")
    .replace(/^0+/, "");
}
