import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { formatLocale, isArabic } from "@/lib/locale";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { safeJsonLd } from "@/lib/json-ld";
import {
  BadgeCheck,
  Bath,
  BedDouble,
  Building2,
  Calendar,
  ChevronRight,
  Cog,
  ExternalLink,
  Fuel,
  Gauge,
  Hash,
  MapPin,
  MessageCircle,
  Phone,
  Ruler,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { cache } from "react";
import type { Role } from "@/generated/prisma/client";
import { getSession } from "@/lib/session";
import { isFavorited } from "@/modules/listings/repository";
import {
  getSimilarListings,
  getVisibleListingBySlug,
} from "@/modules/listings/service";
import { permitAuthorityFor } from "@/modules/listings/property";
import { privateRobots, siteUrl } from "@/lib/seo";
import { parseVideoUrl } from "@/lib/video";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PriceDisplay } from "@/components/shared/price-display";
import { PlateBadge } from "@/components/shared/plate-badge";
import { MobileNumberBadge } from "@/components/shared/mobile-number-badge";
import {
  formatMobile,
  formatMobileInternational,
  MOBILE_PATTERNS,
  mobilePatterns,
  operatorName,
} from "@/modules/listings/mobile-numbers";
import { SpecList } from "@/components/shared/spec-list";
import { ShareButton } from "@/components/shared/share-button";
import { ListingTracker } from "@/components/shared/listing-tracker";
import { ReportDialog } from "@/components/shared/report-dialog";
import { FavoriteButton } from "@/components/shared/favorite-button";
import { ListingCard } from "@/components/shared/listing-card";
import { ListingGallery } from "@/components/shared/listing-gallery";
import { ExpandableText } from "@/components/shared/expandable-text";
import { BackButton } from "@/components/shared/back-button";
import { RecentlyViewedTracker } from "@/components/shared/recently-viewed";
import { Link } from "@/i18n/navigation";
import { Rail } from "@/components/motion/rail";
import { railItem } from "@/components/motion/rail-item";
import { publicMetadata } from "@/lib/seo";
import { SectionHeading } from "@/components/shared/section-heading";


/** Metadata and the page both need the ad: load it once per request. */
const loadListing = cache(
  async (slug: string, viewerId: string | null, viewerRole: Role | null) =>
    getVisibleListingBySlug(
      slug,
      viewerId && viewerRole ? { id: viewerId, role: viewerRole } : null,
    ),
);

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const session = await getSession();
  const visible = await loadListing(
    id,
    session?.user?.id ?? null,
    session?.user?.role ?? null,
  );
  if (!visible) return {};
  const listing = visible.listing;
  const description = listing.description.slice(0, 160);
  const meta = publicMetadata({
    locale,
    path: `/listings/${listing.slug}`,
    title: listing.title,
    description,
    image: listing.photos[0] ?? null,
  });
  return visible.preview ? { ...meta, ...privateRobots } : meta;
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const visible = await loadListing(
    id,
    session?.user?.id ?? null,
    session?.user?.role ?? null,
  );
  if (!visible) notFound();
  const listing = visible.listing;
  const viewerId = session?.user?.id;
  // Independent lookups: run them together instead of one after another.
  const [favorited, similar] = await Promise.all([
    viewerId ? isFavorited(viewerId, listing.id) : Promise.resolve(false),
    getSimilarListings(listing.category, listing.slug, 3, listing.country),
  ]);

  const t = await getTranslations("detail");
  const tn = await getTranslations("nav");
  const tf = await getTranslations("filters");
  // Number plates are issued per UAE emirate, so they keep the emirate names.
  const te = await getTranslations("emirates");
  const tl = await getTranslations("listing");
  const tp = await getTranslations("plates");
  const tpr = await getTranslations("property");
  const tm = await getTranslations("mobile");
  const activeLocale = await getLocale();
  const previewMessage =
    visible.status === "PENDING"
      ? t("previewPending")
      : visible.status === "DRAFT"
        ? t("previewDraft")
        : visible.status === "REJECTED"
          ? t("previewRejected")
          : visible.preview
            ? t("previewHidden")
            : null;

  const Icon = CATEGORY_ICONS[listing.category];
  const plate =
    listing.category === "plates" &&
    listing.plateEmirate &&
    listing.plateCode &&
    listing.plateNumber
      ? {
          emirate: listing.plateEmirate,
          code: listing.plateCode,
          number: listing.plateNumber,
          type: listing.plateType ?? "private",
        }
      : null;
  const plateLabel = plate
    ? tp("label", {
        emirate: te(plate.emirate),
        code: plate.code,
        number: plate.number,
      })
    : "";
  const mobile =
    listing.category === "mobile-numbers" ? (listing.mobile ?? null) : null;
  const patterns = mobile
    ? mobilePatterns(mobile.number, listing.country)
    : null;
  const mobileSpecs: { label: string; value: string }[] = mobile
    ? [
        {
          label: tm("number"),
          // Keeps the number left-to-right on Arabic pages.
          value: `\u2066${formatMobileInternational(mobile.number, listing.country)}\u2069`,
        },
        { label: tm("operator"), value: operatorName(mobile.operator, activeLocale) },
        { label: tm("planLabel"), value: tm(`plan.${mobile.plan}`) },
        { label: tm("classLabel"), value: tm(`class.${mobile.numberClass}`) },
        ...MOBILE_PATTERNS.filter((p) => patterns![p]).map((p) => ({
          label: tm("patternLabel"),
          value: tm(`pattern.${p}`),
        })).slice(0, 1),
      ]
    : [];
  const video = listing.videoUrl ? parseVideoUrl(listing.videoUrl) : null;
  const nf = new Intl.NumberFormat(formatLocale(activeLocale));

  // Spec rows — only fields that exist for this listing/category
  const plateSpecs: { label: string; value: string }[] = plate
    ? [
        { label: tp("emirate"), value: te(plate.emirate) },
        { label: tp("code"), value: plate.code },
        { label: tp("number"), value: plate.number },
        { label: tp("digits"), value: String(plate.number.length) },
        { label: tp("typeLabel"), value: tp(`type.${plate.type}`) },
      ]
    : [];
  const property =
    listing.category === "property" ? (listing.property ?? null) : null;
  const unitLabel = property ? tpr(`unit.${property.areaUnit}`) : "";
  // The permit's name depends on the emirate (Dubai, Abu Dhabi, other).
  const permitLabel =
    listing.country === "AE"
      ? tpr(`permit.labelEmirate.${permitAuthorityFor(listing.emirate)}`)
      : tpr(`permit.label.${listing.country}`);
  const pricePerUnit =
    property && property.purpose === "sale" && property.areaValue > 0
      ? Math.round(listing.price / property.areaValue)
      : null;
  const propertySpecs: { label: string; value: string }[] = property
    ? [
        { label: tpr("purposeLabel"), value: tpr(`purpose.${property.purpose}`) },
        { label: tpr("typeLabel"), value: tpr(`type.${property.type}`) },
        ...(property.bedrooms != null
          ? [{ label: tpr("bedrooms"), value: property.bedrooms === 0 ? tpr("studio") : nf.format(property.bedrooms) }]
          : []),
        ...(property.bathrooms != null
          ? [{ label: tpr("bathrooms"), value: nf.format(property.bathrooms) }]
          : []),
        { label: tpr("area"), value: `${nf.format(property.areaValue)} ${unitLabel}` },
        ...(property.plotValue != null
          ? [{ label: tpr("plot"), value: `${nf.format(property.plotValue)} ${unitLabel}` }]
          : []),
        ...(pricePerUnit != null
          ? [{ label: tpr("pricePer", { unit: unitLabel }), value: `${listing.currency} ${nf.format(pricePerUnit)}` }]
          : []),
        ...(property.furnishing
          ? [{ label: tpr("furnishingLabel"), value: tpr(`furnishing.${property.furnishing}`) }]
          : []),
        ...(property.completionStatus
          ? [{ label: tpr("completionLabel"), value: tpr(`completion.${property.completionStatus}`) }]
          : []),
        ...(property.handoverYear != null
          ? [{ label: tpr("handoverYear"), value: String(property.handoverYear) }]
          : []),
        ...(property.paymentPlan
          ? [{ label: tpr("paymentPlan"), value: property.paymentPlan }]
          : []),
        ...(property.developer
          ? [{ label: tpr("developer"), value: property.developer }]
          : []),
        ...(property.ownership
          ? [{ label: tpr("ownershipLabel"), value: tpr(`ownership.${property.ownership}`) }]
          : []),
        ...(property.rentFrequency
          ? [{ label: tpr("rentFrequencyLabel"), value: tpr(`rentFrequency.${property.rentFrequency}`) }]
          : []),
        ...(property.cheques != null
          ? [{ label: tpr("cheques"), value: tpr("chequesCount", { count: property.cheques }) }]
          : []),
        ...(property.securityDeposit != null
          ? [{ label: tpr("securityDeposit"), value: `${listing.currency} ${nf.format(property.securityDeposit)}` }]
          : []),
        ...(property.billsIncluded !== undefined
          ? [{ label: tpr("billsIncluded"), value: property.billsIncluded ? tpr("yes") : tpr("no") }]
          : []),
        ...(property.parkingSpaces != null
          ? [{ label: tpr("parking"), value: nf.format(property.parkingSpaces) }]
          : []),
        ...(property.floorLevel != null
          ? [{ label: tpr("floorLevel"), value: property.floorLevel === 0 ? tpr("ground") : nf.format(property.floorLevel) }]
          : []),
        ...(property.totalFloors != null
          ? [{ label: tpr("totalFloors"), value: nf.format(property.totalFloors) }]
          : []),
        ...(listing.year
          ? [{ label: tpr("yearBuilt"), value: String(listing.year) }]
          : []),
        ...(property.permitNumber
          ? [{ label: permitLabel, value: property.permitNumber }]
          : []),
        ...(property.brokerBrn
          ? [{ label: tpr("declaration.brnShort"), value: property.brokerBrn }]
          : []),
        ...(property.companyName
          ? [{ label: tpr("declaration.companyShort"), value: property.companyName }]
          : []),
        ...(property.companyOrn
          ? [{ label: tpr("declaration.ornShort"), value: property.companyOrn }]
          : []),
      ]
    : [];
  const vehicleSpecs: { label: string; value: string }[] = plate || property || mobile
    ? []
    : [
        { label: t("make"), value: listing.make },
        { label: t("model"), value: listing.model },
        ...(listing.trim ? [{ label: t("trim"), value: listing.trim }] : []),
        { label: t("year"), value: String(listing.year) },
        ...(listing.mileageKm != null
          ? [
              {
                label: t("mileage"),
                value: `${nf.format(listing.mileageKm)} ${t("km")}`,
              },
            ]
          : []),
        ...(listing.transmission
          ? [{ label: tf("transmission"), value: tf(listing.transmission) }]
          : []),
        ...(listing.fuelType
          ? [{ label: tf("fuelType"), value: tf(listing.fuelType) }]
          : []),
        ...(listing.regionalSpec
          ? [{ label: tf("regionalSpec"), value: tf(listing.regionalSpec) }]
          : []),
        ...(listing.bodyType
          ? [{ label: t("bodyType"), value: listing.bodyType }]
          : []),
        ...(listing.colour
          ? [{ label: t("colour"), value: listing.colour }]
          : []),
        ...(listing.engineCc
          ? [
              {
                label: t("engineCc"),
                value: `${nf.format(listing.engineCc)} ${t("cc")}`,
              },
            ]
          : []),
        ...(listing.motoType
          ? [{ label: tf("motoType"), value: tf(listing.motoType) }]
          : []),
        ...(listing.boatType
          ? [{ label: tf("boatType"), value: tf(listing.boatType) }]
          : []),
        ...(listing.lengthFt
          ? [
              {
                label: t("lengthFt"),
                value: `${nf.format(listing.lengthFt)} ${t("ft")}`,
              },
            ]
          : []),
        ...(listing.engineHours
          ? [
              {
                label: t("engineHours"),
                value: `${nf.format(listing.engineHours)} ${t("hours")}`,
              },
            ]
          : []),
        ...(listing.engineType
          ? [{ label: t("engineType"), value: listing.engineType }]
          : []),
        { label: tf("condition"), value: tf(listing.condition) },
        ...(listing.warranty !== undefined
          ? [
              {
                label: t("warranty"),
                value: listing.warranty ? t("warrantyYes") : t("warrantyNo"),
              },
            ]
          : []),
      ];
  const specs = plate
    ? plateSpecs
    : mobile
      ? mobileSpecs
      : property
        ? propertySpecs
        : vehicleSpecs;

  const postedDate = new Intl.DateTimeFormat(formatLocale(activeLocale), {
    dateStyle: "medium",
  }).format(new Date(listing.createdAt));

  const cityName = isArabic(activeLocale) ? listing.cityAr : listing.city;
  const telHref = `tel:+${listing.seller.phone}`;
  const whatsappHref = `https://wa.me/${listing.seller.whatsapp}?text=${encodeURIComponent(
    t("whatsappMessage", {
      title: listing.title,
      url: `${siteUrl()}/${activeLocale}/listings/${listing.slug}`,
    }),
  )}`;
  const sellerName = listing.seller.dealerName ?? listing.seller.name;
  // Region and city names come from the database, so every GCC country works.
  const regionName =
    isArabic(activeLocale) ? listing.regionAr : listing.regionEn;
  const sameAsRegion =
    cityName === regionName ||
    listing.city.toLowerCase() === listing.regionEn.toLowerCase();
  const locationLabel = sameAsRegion
    ? regionName
    : `${cityName}${isArabic(activeLocale) ? "، " : ", "}${regionName}`;

  // Quick-glance facts shown as chips under the title.
  const highlights = mobile
    ? [
        { icon: Hash, label: operatorName(mobile.operator, activeLocale) },
        { icon: Sparkles, label: tm(`class.${mobile.numberClass}`) },
        { icon: Phone, label: tm(`plan.${mobile.plan}`) },
      ]
    : property
    ? [
        { icon: Building2, label: tpr(`type.${property.type}`) },
        ...(property.bedrooms != null
          ? [{ icon: BedDouble, label: tpr("bedsCount", { count: property.bedrooms }) }]
          : []),
        ...(property.bathrooms != null
          ? [{ icon: Bath, label: tpr("bathsCount", { count: property.bathrooms }) }]
          : []),
        { icon: Ruler, label: `${nf.format(property.areaValue)} ${unitLabel}` },
        ...(property.furnishing
          ? [{ icon: Sparkles, label: tpr(`furnishing.${property.furnishing}`) }]
          : []),
      ]
    : plate
    ? [
        { icon: Hash, label: tp(`type.${plate.type}`) },
        {
          icon: Hash,
          label: tp("digitsCount", { count: plate.number.length }),
        },
        { icon: MapPin, label: te(plate.emirate) },
      ]
    : [
        { icon: Calendar, label: String(listing.year) },
        ...(listing.mileageKm != null
          ? [
              {
                icon: Gauge,
                label: `${nf.format(listing.mileageKm)} ${t("km")}`,
              },
            ]
          : []),
        ...(listing.transmission
          ? [{ icon: Cog, label: tf(listing.transmission) }]
          : []),
        ...(listing.fuelType
          ? [{ icon: Fuel, label: tf(listing.fuelType) }]
          : []),
        { icon: Sparkles, label: tf(listing.condition) },
      ];

  const badges =
    listing.sold || listing.premium || listing.featured || listing.urgent ? (
      <>
        {listing.sold && (
          <Badge className="h-6 bg-destructive px-2 text-white">
            {listing.property?.purpose === "rent" ? tl("rented") : tl("sold")}
          </Badge>
        )}
        {listing.premium && <Badge className="h-6 px-2">{tl("premium")}</Badge>}
        {listing.featured && !listing.premium && (
          <Badge variant="featured" className="h-6 px-2">
            {tl("featured")}
          </Badge>
        )}
        {listing.urgent && (
          <Badge className="h-6 bg-destructive px-2 text-white">
            {tl("urgent")}
          </Badge>
        )}
      </>
    ) : null;

  return (
    <div className="container-page pt-0 pb-28 sm:pt-6 lg:pb-14">
      <ListingTracker listingId={listing.id} />
      {previewMessage && (
        <div
          role="status"
          className={`mt-4 mb-4 flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:mt-0 sm:mb-6 sm:flex-row sm:items-center sm:justify-between ${
            visible.status === "REJECTED"
              ? "border-destructive/30 bg-destructive/5"
              : "border-warning/50 bg-warning/10"
          }`}
        >
          <div>
            <p className="font-medium">{previewMessage}</p>
            {visible.status === "REJECTED" && visible.rejectionReason && (
              <p className="mt-1 text-foreground">
                <span className="font-semibold">{t("rejectionReason")}:</span>{" "}
                {visible.rejectionReason}
              </p>
            )}
          </div>
          {/* The seller can fix a rejected or draft ad and send it back for review. */}
          {visible.isOwner &&
            (visible.status === "REJECTED" || visible.status === "DRAFT") && (
              <Button
                variant={visible.status === "REJECTED" ? "accent" : "default"}
                className="shrink-0"
                render={<Link href={`/dashboard/listings/${listing.id}/edit`} />}
              >
                {visible.status === "REJECTED"
                  ? t("editResubmit")
                  : t("editDraft")}
              </Button>
            )}
        </div>
      )}
      {!visible.preview && (
        <RecentlyViewedTracker
          listing={{
            // Only what a card shows; never the seller's contact details.
            id: listing.id,
            slug: listing.slug,
            category: listing.category,
            title: listing.title,
            price: listing.price,
            currency: listing.currency,
            country: listing.country,
            regionEn: listing.regionEn,
            regionAr: listing.regionAr,
            priceAed: listing.priceAed,
            negotiable: listing.negotiable,
            year: listing.year,
            mileageKm: listing.mileageKm,
            emirate: listing.emirate,
            photos: listing.photos.slice(0, 1),
            photoCount: listing.photoCount,
            featured: listing.featured,
            urgent: listing.urgent,
            premium: listing.premium,
            plateEmirate: listing.plateEmirate,
            plateCode: listing.plateCode,
            plateNumber: listing.plateNumber,
            plateType: listing.plateType,
            property: listing.property,
            mobile: listing.mobile,
          }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd({
            "@context": "https://schema.org",
            "@type":
              listing.category === "property"
                ? "RealEstateListing"
                : listing.category === "boats" ||
                    listing.category === "plates" ||
                    listing.category === "mobile-numbers"
                  ? "Product"
                  : "Vehicle",
            name: listing.title,
            description: listing.description.slice(0, 300),
            image: listing.photos,
            ...(plate || property || mobile
              ? {}
              : {
                  brand: listing.make,
                  model: listing.model,
                  vehicleModelDate: listing.year,
                }),
            offers: {
              "@type": "Offer",
              priceCurrency: listing.currency,
              price: listing.price,
              availability: "https://schema.org/InStock",
            },
          }),
        }}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
        {/* Main column */}
        <div className="relative min-w-0">
          {/* Where am I: breadcrumb on larger screens, a back button on phones */}
          <nav
            aria-label={t("breadcrumb")}
            className="mb-4 hidden items-center gap-2 text-sm text-muted-foreground sm:flex"
          >
            <Link href="/" className="transition-colors hover:text-foreground">
              {tn("home")}
            </Link>
            <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
            <Link
              href={`/${listing.category}`}
              className="transition-colors hover:text-foreground"
            >
              {tn(listing.category)}
            </Link>
            {!plate && !property && !mobile && (
              <>
                <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                <Link
                  href={`/${listing.category}?make=${encodeURIComponent(listing.make)}`}
                  className="transition-colors hover:text-foreground"
                >
                  {listing.make}
                </Link>
              </>
            )}
          </nav>
          <BackButton
            fallbackHref={`/${listing.category}`}
            label={t("backToResults")}
            className="absolute start-0 top-3 z-20 sm:hidden"
          />
          {plate && (
            <div className="relative -mx-4 mb-4 flex aspect-[16/9] items-center justify-center overflow-hidden border-b bg-[linear-gradient(135deg,var(--surface),var(--secondary))] sm:mx-0 sm:aspect-[16/7] sm:rounded-xl sm:border">
              <PlateBadge {...plate} size="lg" label={plateLabel} />
              {badges && (
                <div className="absolute start-3 top-3 flex gap-1.5">
                  {badges}
                </div>
              )}
            </div>
          )}
          {mobile && (
            <div className="relative -mx-4 mb-4 flex aspect-[16/9] items-center justify-center overflow-hidden border-b bg-[linear-gradient(135deg,var(--surface),var(--secondary))] sm:mx-0 sm:aspect-[16/7] sm:rounded-xl sm:border">
              <MobileNumberBadge
                size="lg"
                number={mobile.number}
                country={listing.country}
                operator={operatorName(mobile.operator, activeLocale)}
                numberClass={mobile.numberClass}
                classLabel={tm(`class.${mobile.numberClass}`)}
                label={tm("label", {
                  number: formatMobile(mobile.number, listing.country),
                })}
              />
              {badges && (
                <div className="absolute start-3 top-3 flex gap-1.5">
                  {badges}
                </div>
              )}
            </div>
          )}
          {(plate || mobile) && listing.photos.length === 0 ? null : listing.photos.length >
            0 ? (
            <ListingGallery
              photos={listing.photos}
              title={listing.title}
              badges={plate || mobile ? null : badges}
            />
          ) : (
            <div className="relative -mx-4 flex aspect-[4/3] items-center justify-center overflow-hidden bg-muted sm:mx-0 sm:aspect-[16/10] sm:rounded-xl">
              <Icon
                className="size-20 text-muted-foreground/40"
                aria-hidden
              />
              {badges && (
                <div className="absolute start-3 top-3 flex gap-1.5">
                  {badges}
                </div>
              )}
            </div>
          )}

          {/* Title / price */}
          <div className="mt-4 sm:mt-6">
            <h1 className="font-heading text-2xl leading-tight font-bold tracking-tight sm:text-[1.75rem]">
              {listing.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <PriceDisplay
                amount={listing.price}
                currency={listing.currency}
                className="font-heading text-2xl font-extrabold text-primary sm:text-3xl"
              />
              {property?.purpose === "rent" && property.rentFrequency && (
                <span className="text-sm font-medium text-muted-foreground">
                  {tpr(`per.${property.rentFrequency}`)}
                </span>
              )}
              {property && (
                <span className="rounded-md bg-primary/[0.08] px-2 py-1 text-xs font-semibold text-primary">
                  {property.completionStatus === "off_plan"
                    ? tpr("completion.off_plan")
                    : tpr(`purpose.${property.purpose}`)}
                </span>
              )}
              {listing.negotiable && (
                <span className="rounded-md bg-success/10 px-2 py-1 text-xs font-semibold text-success">
                  {tl("negotiable")}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden />
                {locationLabel}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-4" aria-hidden />
                {t("postedOn", { date: postedDate })}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                {t("adId", { id: listing.id.slice(0, 8).toUpperCase() })}
              </span>
            </div>

            {/* Key facts */}
            <ul
              aria-label={t("keyFacts")}
              className="-mx-4 mt-4 scrollbar-none flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
            >
              {highlights.map(({ icon: HIcon, label }) => (
                <li
                  key={label}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border bg-surface px-3 text-sm font-medium"
                >
                  <HIcon className="size-4 text-muted-foreground" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>

            {/* Actions */}
            <div className="mt-5 flex items-center gap-2 border-y py-3">
              <FavoriteButton
                key={listing.id}
                listingId={listing.id}
                initial={favorited}
                className="h-10 flex-1 sm:flex-none"
              />
              <span data-track="share" className="contents">
                <ShareButton
                  title={listing.title}
                  className="h-10 flex-1 sm:flex-none"
                />
              </span>
              <ReportDialog
                listingId={listing.id}
                requireGuestContact={!session?.user?.id}
                triggerClassName="h-10 w-10 shrink-0 border sm:ms-auto sm:w-auto sm:border-0"
                labelClassName="sr-only sm:not-sr-only"
              />
            </div>
          </div>

          {/* Specifications */}
          <section className="mt-8">
            <h2 className="font-heading text-lg font-bold">{t("specs")}</h2>
            <div className="mt-4">
              <SpecList specs={specs} />
            </div>
          </section>

          {property && property.amenities.length > 0 && (
            <section className="mt-8">
              <h2 className="font-heading text-lg font-bold">
                {tpr("amenitiesLabel")}
              </h2>
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {property.amenities.map((a) => (
                  <li
                    key={a}
                    className="flex items-center gap-2 rounded-lg border bg-surface px-3 py-2.5 text-sm"
                  >
                    <BadgeCheck
                      className="size-4 shrink-0 text-primary"
                      aria-hidden
                    />
                    {tpr(`amenity.${a}`)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {property?.permitNumber && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border bg-surface px-3 py-2.5 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="space-y-1">
                <p>
                  {permitLabel}:{" "}
                  <span className="font-semibold text-foreground tabular-nums">
                    {property.permitNumber}
                  </span>
                </p>
                {property.brokerBrn && (
                  <p>
                    {tpr("declaration.brn")}:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {property.brokerBrn}
                    </span>
                  </p>
                )}
                {property.companyName && (
                  <p>
                    {tpr("declaration.company")}:{" "}
                    <span className="font-semibold text-foreground">
                      {property.companyName}
                    </span>
                    {property.companyOrn && (
                      <>
                        {" · "}
                        {tpr("declaration.orn")}:{" "}
                        <span className="font-semibold text-foreground tabular-nums">
                          {property.companyOrn}
                        </span>
                      </>
                    )}
                  </p>
                )}
                <p className="text-xs">{tpr("permit.disclaimer")}</p>
              </div>
            </div>
          )}

          {/* Description */}
          <section className="mt-8">
            <h2 className="font-heading text-lg font-bold">
              {t("description")}
            </h2>
            <div className="mt-3">
              <ExpandableText
                text={listing.description}
                moreLabel={t("readMore")}
                lessLabel={t("showLess")}
              />
            </div>
          </section>

          {/* Social video */}
          {video && (
            <section className="mt-8">
              <h2 className="font-heading text-lg font-bold">{t("video")}</h2>
              {video.embedUrl ? (
                <div className="mt-4 aspect-video overflow-hidden rounded-xl border">
                  <iframe
                    src={video.embedUrl}
                    title={t("video")}
                    className="size-full"
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="lg"
                  className="mt-4"
                  render={
                    <a
                      href={video.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                >
                  <ExternalLink className="size-4" aria-hidden />
                  {t("watchOn", { provider: video.provider })}
                </Button>
              )}
            </section>
          )}
        </div>

        {/* Seller panel */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <section
            aria-labelledby="seller-heading"
            className="rounded-xl border bg-card"
          >
            <h2 id="seller-heading" className="sr-only">
              {t("sellerTitle")}
            </h2>
            {/* Desktop: price stays beside the contact buttons while scrolling */}
            <div className="hidden border-b p-5 lg:block">
              <PriceDisplay
                amount={listing.price}
                currency={listing.currency}
                className="block font-heading text-2xl font-extrabold text-primary"
              />
              {listing.negotiable && (
                <span className="mt-1 inline-block text-xs font-semibold text-success">
                  {tl("negotiable")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 p-5">
              <Avatar className="size-12">
                <AvatarFallback className="bg-primary font-heading text-lg font-bold text-primary-foreground">
                  {/* Same name as the label beside it (the dealer name for dealers). */}
                  {Array.from(sellerName.trim())[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-heading text-base font-bold">
                  <span className="truncate">{sellerName}</span>
                  {listing.seller.verified && (
                    <BadgeCheck
                      className="size-5 shrink-0 text-primary"
                      aria-label={t("verified")}
                    />
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("memberSince", { year: listing.seller.since })}
                </p>
              </div>
            </div>
            <div className="hidden flex-col gap-2 border-t p-5 lg:flex">
              <Button size="xl" render={<a href={telHref} data-track="call" />}>
                <Phone className="size-4" aria-hidden />
                {t("call")}
              </Button>
              <Button
                size="xl"
                variant="whatsapp"
                render={
                  <a
                    href={whatsappHref}
                    data-track="whatsapp"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <MessageCircle className="size-4" aria-hidden />
                {t("whatsapp")}
              </Button>
            </div>
          </section>
          <p className="flex gap-2.5 rounded-xl border bg-surface p-4 text-sm leading-relaxed text-muted-foreground">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden
            />
            {mobile
              ? tm("safetyNote")
              : property
                ? tpr("safetyNote")
                : t("safetyNote")}
          </p>
        </aside>
      </div>

      {/* Phones: contact stays one tap away while scrolling */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="container-page flex items-center gap-2 py-2.5">
          <div className="min-w-0 flex-1">
            <PriceDisplay
              amount={listing.price}
              currency={listing.currency}
              className="block truncate font-heading text-base font-extrabold text-primary"
            />
            <p className="truncate text-xs text-muted-foreground">
              {sellerName}
            </p>
          </div>
          <Button
            size="lg"
            aria-label={t("call")}
            className="h-11 shrink-0 px-4 max-[399px]:w-11 max-[399px]:px-0"
            render={<a href={telHref} data-track="call" />}
          >
            <Phone className="size-[1.1rem]" aria-hidden />
            <span className="max-[399px]:sr-only">{t("call")}</span>
          </Button>
          <Button
            size="lg"
            variant="whatsapp"
            aria-label={t("whatsapp")}
            className="h-11 shrink-0 px-4 max-[339px]:w-11 max-[339px]:px-0"
            render={
              <a
                href={whatsappHref}
                    data-track="whatsapp"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <MessageCircle className="size-4" aria-hidden />
            <span className="max-[339px]:sr-only">{t("whatsapp")}</span>
          </Button>
        </div>
      </div>

      {/* Similar listings */}
      {similar.length > 0 && (
        <section className="mt-12 border-t pt-10">
          <SectionHeading title={t("similar")} />
          <div className="mt-6">
            <Rail className="sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {similar.map((l) => (
                <div key={l.slug} className={railItem}>
                  <ListingCard listing={l} />
                </div>
              ))}
            </Rail>
          </div>
        </section>
      )}
    </div>
  );
}
