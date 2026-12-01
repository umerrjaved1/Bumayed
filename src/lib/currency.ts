import {
  GCC_COUNTRIES,
  gccByCurrency,
  type CurrencyCode,
} from "@/lib/gcc";
import { formatLocale, isArabic } from "@/lib/locale";

/**
 * Prices are stored in whole units of the listing's own currency (a Saudi ad
 * says SAR 85,000), plus an AED-equivalent used only to filter and sort
 * across countries. Whole units keep the model simple: no decimals anywhere.
 */

/** Highest price accepted, expressed in AED so it means the same in every currency. */
export const MAX_PRICE_AED = 100_000_000;

export function isCurrency(value: string | null | undefined): value is CurrencyCode {
  return !!gccByCurrency(value);
}

function rate(currency: CurrencyCode): number {
  return gccByCurrency(currency)?.aedPerUnit ?? 1;
}

/** SAR 85,000 → the AED amount used for cross-country search and sorting. */
export function toAedEquivalent(amount: number, currency: CurrencyCode): number {
  return Math.round(amount * rate(currency));
}

/**
 * The most a price in `currency` may be. Rounded down so that its AED
 * equivalent never goes over MAX_PRICE_AED.
 */
export function maxPriceFor(currency: CurrencyCode): number {
  return Math.floor(MAX_PRICE_AED / rate(currency));
}

/**
 * Turn a price range typed in `currency` into AED-equivalent bounds for the
 * database. The minimum rounds down and the maximum rounds up, so an ad that
 * sits exactly on the edge is never wrongly left out.
 */
export function rangeToAed(
  range: { min?: number; max?: number },
  currency: CurrencyCode,
): { min?: number; max?: number } {
  const r = rate(currency);
  // No ad is priced above MAX_PRICE_AED, so bounds are clamped just past it.
  // Without this, a big number in a strong currency (KWD, BHD, OMR) converts
  // to more than the 32-bit price column holds and the search query fails.
  const clamp = (n: number) => Math.min(Math.max(n, 0), MAX_PRICE_AED + 1);
  return {
    min: range.min == null ? undefined : clamp(Math.floor(range.min * r)),
    max: range.max == null ? undefined : clamp(Math.ceil(range.max * r)),
  };
}

/** "SAR 85,000" / "85,000 ر.س." — whole amounts, Western digits in both languages. */
export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  locale: string,
): string {
  const country = gccByCurrency(currency) ?? GCC_COUNTRIES[0]!;
  const tag = isArabic(locale)
    ? `ar-${country.code}-u-nu-latn`
    : `en-${country.code}`;
  const options: Intl.NumberFormatOptions = {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    numberingSystem: "latn",
  };
  try {
    return new Intl.NumberFormat(tag, options).format(amount);
  } catch {
    return new Intl.NumberFormat(formatLocale(locale), options).format(amount);
  }
}
