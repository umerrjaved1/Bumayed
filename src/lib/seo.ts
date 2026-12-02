import type { Metadata } from "next";
import { isArabic } from "@/lib/locale";

const LOCALES = ["en", "ar"] as const;

export function siteUrl(): string {
  // Canonical, sitemap and share links always use the official domain.
  // (AUTH_URL is only for sign-in callbacks and payment return links.)
  const raw = process.env.SITE_URL || "https://www.bumayed.com";
  return raw.replace(/\/$/, "");
}

export function localizedPath(locale: string, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl()}/${locale}${clean === "/" ? "" : clean}`;
}

/** Public page metadata: unique title, canonical, Open Graph, en/ar alternates. */
export function publicMetadata(input: {
  locale: string;
  path: string;
  title: string;
  description: string;
  image?: string | null;
}): Metadata {
  const canonical = localizedPath(input.locale, input.path);
  const languages = Object.fromEntries(
    LOCALES.map((locale) => [locale, localizedPath(locale, input.path)]),
  );
  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical,
      languages: { ...languages, "x-default": localizedPath("en", input.path) },
    },
    openGraph: {
      title: input.title,
      description: input.description,
      url: canonical,
      siteName: "BuMayed",
      locale: isArabic(input.locale) ? "ar_AE" : "en_AE",
      type: "website",
      images: input.image ? [{ url: input.image }] : undefined,
    },
  };
}

export const privateRobots: Metadata = {
  robots: { index: false, follow: false },
};
