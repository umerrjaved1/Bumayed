import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Languages,
  Megaphone,
  MessagesSquare,
  ShieldCheck,
  Store,
} from "lucide-react";
import { SearchBar } from "@/components/shared/search-bar";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { CategoryCard } from "@/components/shared/category-card";
import { PlateBadge } from "@/components/shared/plate-badge";
import { ListingCard } from "@/components/shared/listing-card";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Rail } from "@/components/motion/rail";
import { railItem } from "@/components/motion/rail-item";
import { getSession } from "@/lib/session";
import { getHomeData } from "@/modules/listings/cache";
import { selectedCountry } from "@/lib/country";
import { getRegionsWithCities } from "@/modules/locations/service";
import { RecentlyViewedRail } from "@/components/shared/recently-viewed";
import { Link } from "@/i18n/navigation";
import { BoostTiers } from "@/components/payments/boost-tiers";
import { listPromotionOffers } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

const CATEGORY_IMAGES = {
  cars: "/seed-photos/mercedes-g63-amg-2024.jpg",
  motorcycles: "/seed-photos/harley-fat-boy-114-2021.jpg",
  boats: "/seed-photos/gulf-craft-majesty-62-2020.jpg",
} as const;

const HERO_IMAGE = "/seed-photos/toyota-land-cruiser-gxr-2022.jpg";

/** Listing grid: a swipe row on phones, 2 → 3 columns from tablet up. */
function ListingGrid({
  listings,
}: {
  listings: Awaited<ReturnType<typeof getHomeData>>["featured"];
}) {
  return (
    <Rail className="sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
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
}: {
  params: Promise<{ locale: string }>;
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
  // UAE keeps its own wording ("7 emirates"); every other view says GCC / regions.
  const inUae = country === "AE";
  const {
    cars: carCount,
    motorcycles: motoCount,
    boats: boatCount,
    plates: plateCount,
    property: propertyCount,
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
  ].filter(
    // Number plates are issued per UAE emirate, so only the UAE (or all of the GCC) lists them.
    (c) => c.key !== "plates" || country === undefined || country === "AE",
  ) as {
    key: "cars" | "motorcycles" | "boats" | "plates" | "property";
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


  return (
    <div className="overflow-x-clip">
      {/* ---------------- Hero: search is the primary task ---------------- */}
      <section className="relative isolate overflow-hidden bg-ink text-ink-foreground">
        <Image
          src={HERO_IMAGE}
          alt=""
          fill
          preload
          quality={60}
          sizes="100vw"
          className="-z-20 object-cover object-[75%_center] opacity-60 rtl:object-[25%_center]"
        />
        {/* One overlay: solid on the copy side so text and the form stay legible. */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/90 to-ink/40 rtl:bg-gradient-to-l" />

        <div className="container-page py-10 sm:py-14 lg:py-20">
          <div className="max-w-3xl">
            <h1 className="font-heading text-[1.75rem] leading-tight font-bold tracking-tight sm:text-4xl lg:text-[2.75rem]">
              {inUae ? t("heroTitle") : t("heroTitleGcc")}
            </h1>
            <p className="mt-3 max-w-2xl text-base text-white/75 sm:text-lg">
              {inUae ? t("heroSubtitle") : t("heroSubtitleGcc")}
            </p>
          </div>

          <div className="mt-7 max-w-4xl sm:mt-8">
            <SearchBar
              popular={popularMakes}
              regions={regions}
              country={country}
              showPlates={country === undefined || country === "AE"}
            />
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2">
                <Icon className="size-4 text-accent" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------- Categories ---------------- */}
      <section className="container-page py-10 sm:py-14">
        <SectionHeading
          title={t("browseCategories")}
          subtitle={t("categoriesSubtitle")}
        />
        <ul
          className={`mt-6 grid grid-cols-2 gap-3 sm:gap-4 max-lg:[&>li:last-child:nth-child(odd)]:col-span-2 ${categories.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}
        >
          {categories.map(({ key, href, icon, count }) => (
            <li key={key}>
              <CategoryCard
                href={href}
                icon={icon}
                title={tc(key)}
                description={tc(`${key}Description`)}
                image={
                  key === "plates" || key === "property"
                    ? undefined
                    : CATEGORY_IMAGES[key]
                }
                visual={
                  key === "property" ? (
                    <Building2
                      className="size-14 text-primary/70"
                      strokeWidth={1.4}
                    />
                  ) : key === "plates" ? (
                    <PlateBadge
                      emirate="DXB"
                      code="A"
                      number="7"
                      size="sm"
                      label=""
                    />
                  ) : undefined
                }
                countLabel={t("adsCount", { count })}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- Recently viewed (only for returning visitors) ---------------- */}
      <RecentlyViewedRail
        title={t("recentTitle")}
        subtitle={t("recentSubtitle")}
        clearLabel={tcommon("clear")}
      />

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

      {/* ---------------- Popular makes ---------------- */}
      {popularMakes.length > 0 && (
        <section className="container-page py-10 sm:py-14">
          <SectionHeading
            title={t("popularMakes")}
            subtitle={t("makesSubtitle")}
          />
          <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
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
