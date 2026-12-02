import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    // Plain "ar"/"en" so every link and canonical URL uses /ar or /en.
    // Western digits come from formatLocale() in our own formatters, and
    // Arabic plural messages print counts with {count}, not #.
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
