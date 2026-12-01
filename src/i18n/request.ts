import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { formatLocale } from "@/lib/locale";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    // ar-u-nu-latn keeps Arabic wording and forces Western digits in counts.
    locale: locale === "ar" ? formatLocale(locale) : locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
