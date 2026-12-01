/** True for the Arabic site, including the Latin-digit locale tag. */
export function isArabic(locale: string | null | undefined): boolean {
  return !!locale && (locale === "ar" || locale.startsWith("ar-") || locale.startsWith("ar_"));
}

/** Route and API locale: "ar" or "en", never a Unicode extension. */
export function appLocale(locale: string | null | undefined): "ar" | "en" {
  return isArabic(locale) ? "ar" : "en";
}

/**
 * Formatting locale. Arabic keeps Arabic month names, but digits stay 123
 * (`nu-latn`) in both languages.
 */
export function formatLocale(locale: string | null | undefined): string {
  return isArabic(locale) ? "ar-u-nu-latn" : "en-AE";
}
