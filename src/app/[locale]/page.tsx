import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ArrowRight,
  BadgeCheck,
  Languages,
  Megaphone,
  MessagesSquare,
  ShieldCheck,
  Store,
} from "lucide-react";
import { BrandBanner } from "@/components/shared/brand-banner";
import { isUaeDaytime } from "@/lib/uae-daylight";
import { HeroSearch } from "@/components/shared/hero-search";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { CategoryCard } from "@/components/shared/category-card";
import { ListingCard } from "@/components/shared/listing-card";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Rail } from "@/components/motion/rail";
import { railItem } from "@/components/motion/rail-item";
import { getSession } from "@/lib/session";
import {
  getCachedMakesForCategory,
  getHomeData,
} from "@/modules/listings/cache";
import { gccByCode } from "@/lib/gcc";
import type { VehicleCategoryCode } from "@/modules/listings/types";
import { selectedCountry } from "@/lib/country";
import { getRegionsWithCities } from "@/modules/locations/service";
import { RecentlyViewedRail } from "@/components/shared/recently-viewed";
import { Link } from "@/i18n/navigation";
import { BoostTiers } from "@/components/payments/boost-tiers";
import { listPromotionOffers } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

/** Live ad numbers (banner badge, categories) are hidden for now. */
const SHOW_AD_COUNTS: boolean = false;

/** Listing grid: a swipe row on phones, 2 → 4 columns from tablet up. */
function ListingGrid({
  listings,
}: {
  listings: Awaited<ReturnType<typeof getHomeData>>["featured"];
}) {
  return (
    <Rail className="sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
      {listings.map((listing) => (
        <div key={listing.slug} className={`${railItem} h-auto sm:h-full`}>
          <ListingCard listing={listing} />
        </div>
      ))}
    </Rail>
  );
}

export default async function HomePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ scene?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tc = await getTranslations("categories");
  const tcommon = await getTranslations("common");

  // Public rows and counts come from a short-lived shared cache (see cache.ts).
  // If Postgres is down, still paint the homepage instead of a blank error.
  let country: Awaited<ReturnType<typeof selectedCountry>> = "AE";
  let featured: Awaited<ReturnType<typeof getHomeData>>["featured"] = [];
  let latest: Awaited<ReturnType<typeof getHomeData>>["latest"] = [];
  let popularMakes: string[] = [];
  let counts: Awaited<ReturnType<typeof getHomeData>>["counts"] = {
    cars: 0,
    motorcycles: 0,
    boats: 0,
    plates: 0,
    property: 0,
    "mobile-numbers": 0,
  };
  let session: Awaited<ReturnType<typeof getSession>> = null;
  let regions: Awaited<ReturnType<typeof getRegionsWithCities>> = [];
  // Boost prices for the pricing teaser; the section is simply hidden if they cannot load.
  const boostOffers = await listPromotionOffers().catch(() => []);
  try {
    country = await selectedCountry();
    const loaded = await Promise.all([
      getHomeData(country),
      getSession(),
      // Regions of the selected country for the search box (none for the whole GCC).
      country ? getRegionsWithCities(country) : Promise.resolve([]),
    ]);
    featured = loaded[0].featured;
    latest = loaded[0].latest;
    popularMakes = loaded[0].popularMakes;
    counts = loaded[0].counts;
    session = loaded[1];
    regions = loaded[2];
  } catch (error) {
    console.warn("Homepage is showing without live ads.", error);
    regions = [
      ["AUH", "Abu Dhabi", "أبوظبي"],
      ["DXB", "Dubai", "دبي"],
      ["SHJ", "Sharjah", "الشارقة"],
      ["AJM", "Ajman", "عجمان"],
      ["UAQ", "Umm Al Quwain", "أم القيوين"],
      ["RAK", "Ras Al Khaimah", "رأس الخيمة"],
      ["FUJ", "Fujairah", "الفجيرة"],
    ].map(([code, nameEn, nameAr]) => ({
      code,
      nameEn,
      nameAr,
      cities: [],
    }));
  }
  const {
    cars: carCount,
    motorcycles: motoCount,
    boats: boatCount,
    plates: plateCount,
    property: propertyCount,
    "mobile-numbers": mobileCount,
  } = counts;

  // Dealers go straight to packages; everyone else signs up as a dealer first.
  const role = session?.user?.role;
  const dealerCtaHref =
    role === "DEALER" || role === "SUPER_ADMIN"
      ? "/dashboard/packages"
      : session?.user
        ? "/dashboard"
        : "/auth/register?type=dealer";

  const categories = [
    { key: "cars", href: "/cars", icon: CATEGORY_ICONS.cars, count: carCount },
    {
      key: "motorcycles",
      href: "/motorcycles",
      icon: CATEGORY_ICONS.motorcycles,
      count: motoCount,
    },
    { key: "boats", href: "/boats", icon: CATEGORY_ICONS.boats, count: boatCount },
    { key: "plates", href: "/plates", icon: CATEGORY_ICONS.plates, count: plateCount },
    {
      key: "property",
      href: "/property",
      icon: CATEGORY_ICONS.property,
      count: propertyCount,
    },
    {
      key: "mobile-numbers",
      href: "/mobile-numbers",
      icon: CATEGORY_ICONS["mobile-numbers"],
      count: mobileCount,
    },
  ].filter(
    // Number plates are issued per UAE emirate, so only the UAE (or all of the GCC) lists them.
    (c) => c.key !== "plates" || country === undefined || country === "AE",
  ) as {
    key: VehicleCategoryCode;
    href: string;
    icon: (typeof CATEGORY_ICONS)["cars"];
    count: number;
  }[];

  const steps = [
    { icon: Megaphone, title: t("howStep1Title"), body: t("howStep1Body") },
    {
      icon: MessagesSquare,
      title: t("howStep2Title"),
      body: t("howStep2Body"),
    },
    { icon: BadgeCheck, title: t("howStep3Title"), body: t("howStep3Body") },
  ];

  const trust = [
    { icon: ShieldCheck, label: t("trustModerated") },
    { icon: Store, label: t("trustDealers") },
    { icon: Languages, label: t("trustBilingual") },
  ];

  // Make and model lists for the search panel; without them it falls back to keyword.
  const [carMakes, motoMakes, boatMakes] = await Promise.all(
    (["cars", "motorcycles", "boats"] as const).map((c) =>
      getCachedMakesForCategory(c).catch(() => []),
    ),
  );

  // ?scene=day or ?scene=night previews a banner whatever the time is.
  const { scene: asked } = await searchParams;
  const scene =
    asked === "day" || asked === "night"
      ? asked
      : isUaeDaytime()
        ? "day"
        : "night";
  const liveAds = categories.reduce((sum, c) => sum + c.count, 0);
  // In the order they stand in the banner photo, not menu order.
  const stops = (["cars", "motorcycles", "plates", "boats", "property"] as const)
    .flatMap((key) => categories.filter((c) => c.key === key))
    .map(({ key, href, count }) => ({
      key,
      href,
      name: tc(key),
      moment: scene === "day" ? t(`storyStop.${key}`) : undefined,
      ads:
        SHOW_AD_COUNTS && count > 0 ? t("adsCount", { count }) : undefined,
    }));

  return (
    <div className="overflow-x-clip">
      {/* ---------------- Brand banner, with the search panel over its lower edge ---------------- */}
      <BrandBanner
        scene={scene}
        badge={
          SHOW_AD_COUNTS && liveAds > 0
            ? t("liveAds", { count: liveAds })
            : undefined
        }
        {...(scene === "night"
          ? {
              title: t("storyStart"),
              titleAccent: t("storyEnd"),
              subtitle: t("nightSubtitle"),
            }
          : {
              title: t("dayTitle"),
              subtitle:
                country === "AE" ? t("daySubtitle") : t("daySubtitleGcc"),
            })}
        cta={t("boostPostCta")}
        stops={stops}
      />

      <div className="container-page relative z-10 -mt-14">
        <HeroSearch
          categories={categories.map(({ key }) => key)}
          makes={{ cars: carMakes, motorcycles: motoMakes, boats: boatMakes }}
          regions={regions}
          country={country}
          advancedLabel={t("advancedSearch")}
          currency={(country && gccByCode(country)?.currency) || "AED"}
        />
        <ul className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {trust.map(({ icon: Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-2">
              <Icon className="size-4 text-accent-strong" aria-hidden />
              {label}
            </li>
          ))}
        </ul>
      </div>

      {/* ---------------- Categories ---------------- */}
      <section className="container-page py-10 sm:py-14">
        <SectionHeading
          title={t("browseCategories")}
          subtitle={
            country === "AE"
              ? t("categoriesSubtitle")
              : t("categoriesSubtitleGcc")
          }
        />
        {/* Phones: two across, a leftover card filling the row. Desktop: one row. */}
        <ul
          className={`mt-6 grid grid-cols-2 gap-3 sm:gap-4 max-lg:[&>li:last-child:nth-child(odd)]:col-span-2 ${categories.length === 6 ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}
        >
          {categories.map(({ key, href, count }) => (
            <li
              key={key}
              className="aspect-[47/43] max-lg:[&:last-child:nth-child(odd)]:aspect-[96/38] lg:aspect-[3/4]"
            >
              <CategoryCard
                category={key}
                href={href}
                title={tc(key)}
                countLabel={
                  SHOW_AD_COUNTS ? t("adsCount", { count }) : undefined
                }
              />
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- Featured ---------------- */}
      {featured.length > 0 && (
        <section className="container-page pb-10 sm:pb-14">
          <SectionHeading
            title={t("featuredAds")}
            subtitle={t("featuredSubtitle")}
            action={{ href: "/cars", label: t("viewAll") }}
          />
          <div className="mt-6">
            <ListingGrid listings={featured} />
          </div>
        </section>
      )}

      {/* ---------------- Latest ---------------- */}
      {latest.length > 0 && (
        <section className="border-y bg-surface">
          <div className="container-page py-10 sm:py-14">
            <SectionHeading
              title={t("latestAds")}
              subtitle={t("latestSubtitle")}
              action={{ href: "/cars?sort=newest", label: t("viewAll") }}
            />
            <div className="mt-6">
              <ListingGrid listings={latest} />
            </div>
          </div>
        </section>
      )}

      {/* ---------------- Recently viewed (only for returning visitors) ---------------- */}
      <RecentlyViewedRail
        title={t("recentTitle")}
        subtitle={t("recentSubtitle")}
        clearLabel={tcommon("clear")}
      />

      {/* ---------------- Popular makes ---------------- */}
      {popularMakes.length > 0 && (
        <section className="container-page py-10 sm:py-14">
          <SectionHeading
            title={t("popularMakes")}
            subtitle={t("makesSubtitle")}
          />
          <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] sm:gap-3">
            {popularMakes.slice(0, 12).map((make) => (
              <li key={make}>
                <Link
                  href={`/cars?make=${encodeURIComponent(make)}`}
                  className="flex h-12 items-center justify-between gap-2 rounded-lg border bg-card px-4 text-sm font-semibold transition-colors hover:border-primary/40 hover:bg-surface"
                >
                  <span className="truncate">{make}</span>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------- How it works ---------------- */}
      <section className="border-t bg-surface">
        <div className="container-page py-10 sm:py-14">
          <SectionHeading title={t("howItWorks")} subtitle={t("howSubtitle")} />
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, body }, i) => (
              <li
                key={i}
                className="flex gap-4 rounded-xl border bg-card p-5 sm:p-6"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-accent">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h3 className="mt-0.5 font-heading text-base font-bold">
                    {title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- Boost teaser: posting is free, boosting is optional ---------------- */}
      {boostOffers.length > 0 && (
        <section className="border-y bg-surface">
          <div className="container-page py-10 sm:py-14">
            <SectionHeading title={t("boostTitle")} subtitle={t("boostSubtitle")} />
            <div className="mt-8">
              <BoostTiers offers={boostOffers} />
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                variant="accent"
                size="lg"
                render={<Link href="/dashboard/listings/new" />}
              >
                {t("boostPostCta")}
              </Button>
              <Button variant="outline" size="lg" render={<Link href="/pricing" />}>
                {t("boostSeeAll")}
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* ---------------- Dealer CTA ---------------- */}
      <section className="container-page py-10 sm:py-14">
        <div className="flex flex-col gap-6 rounded-xl bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
              <Store className="size-4" aria-hidden />
              {t("ctaEyebrow")}
            </p>
            <h2 className="mt-2 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              {t("dealerPromoTitle")}
            </h2>
            <p className="mt-2 text-base text-white/75">
              {t("dealerPromoBody")}
            </p>
          </div>
          <Button
            variant="accent"
            size="xl"
            className="w-full sm:w-auto"
            render={<Link href={dealerCtaHref} />}
          >
            {t("dealerPromoCta")}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Button>
        </div>
      </section>
    </div>
  );
}
