import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { localizedPath } from "@/lib/seo";
import { PUBLIC_LISTINGS_TAG } from "@/modules/listings/invalidate";

export const dynamic = "force-dynamic";

const STATIC_PATHS = [
  "/",
  "/cars",
  "/motorcycles",
  "/boats",
  "/plates",
  "/property",
  "/mobile-numbers",
  "/brands",
  "/about",
  "/pricing",
  "/faq",
  "/terms",
  "/privacy",
  "/contact",
];

/**
 * Crawlers hit this often and the database is far away, so the ad list is
 * kept for an hour and refreshed sooner when an ad changes.
 */
const sitemapListings = unstable_cache(
  async () => {
    const rows = await prisma.listing.findMany({
      // Only countries that are switched on: nothing is advertised before launch.
      where: { status: "ACTIVE", emirate: { country: { isActive: true } } },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    });
    // The cache stores JSON, so the date is kept as text.
    return rows.map((r) => ({
      slug: r.slug,
      updatedAt: r.updatedAt.toISOString(),
    }));
  },
  ["sitemap-listings"],
  { revalidate: 3600, tags: [PUBLIC_LISTINGS_TAG] },
);

/** Active listings only. Drafts, pending, and private areas stay out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await sitemapListings();

  const entries: MetadataRoute.Sitemap = [];
  for (const path of STATIC_PATHS) {
    entries.push({
      url: localizedPath("en", path),
      alternates: {
        languages: {
          en: localizedPath("en", path),
          ar: localizedPath("ar", path),
        },
      },
    });
    entries.push({
      url: localizedPath("ar", path),
      alternates: {
        languages: {
          en: localizedPath("en", path),
          ar: localizedPath("ar", path),
        },
      },
    });
  }

  for (const listing of listings) {
    const path = `/listings/${listing.slug}`;
    for (const locale of ["en", "ar"] as const) {
      entries.push({
        url: localizedPath(locale, path),
        lastModified: listing.updatedAt,
      });
    }
  }

  return entries;
}
