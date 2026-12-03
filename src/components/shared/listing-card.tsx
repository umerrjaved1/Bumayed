/**
 * Server-rendered by default (no "use client"): only the save heart below
 * hydrates. Client components such as Recently viewed can still import it.
 */
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import {
  BadgeCheck,
  Building2,
  Camera,
  Car,
  CircleGauge,
  Hash,
  MapPin,
  Ship,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PriceDisplay } from "@/components/shared/price-display";
import { PlateBadge } from "@/components/shared/plate-badge";
import { SaveHeart } from "@/components/shared/save-heart";
import { formatLocale, isArabic } from "@/lib/locale";
import type { ListingPublicDto } from "@/modules/listings/types";

const CATEGORY_ICONS = {
  cars: Car,
  motorcycles: CircleGauge,
  boats: Ship,
  plates: Hash,
  property: Building2,
};

/** The fields a card needs (also what "Recently viewed" keeps on the device). */
export type ListingCardData = Partial<
  Pick<
    ListingPublicDto,
    "price" | "currency" | "country" | "regionEn" | "regionAr"
  >
> &
  Pick<
    ListingPublicDto,
    | "id"
    | "slug"
    | "category"
    | "title"
    | "priceAed"
    | "negotiable"
    | "year"
    | "mileageKm"
    | "emirate"
    | "photos"
    | "photoCount"
    | "featured"
    | "urgent"
    | "premium"
    | "plateEmirate"
    | "plateCode"
    | "plateNumber"
    | "plateType"
    | "property"
  > & {
    /** Only the seller type is read; saved "Recently viewed" entries omit it. */
    seller?: Pick<ListingPublicDto["seller"], "type">;
  };

export function ListingCard({
  listing,
  priority = false,
}: {
  listing: ListingCardData;
  priority?: boolean;
}) {
  const t = useTranslations("listing");
  const te = useTranslations("emirates");
  const tp = useTranslations("plates");
  const tf = useTranslations("filters");
  const tpr = useTranslations("property");
  const locale = useLocale();
  // Region names come with the ad; entries saved on this device before
  // countries existed fall back to the UAE emirate names.
  const regionLabel = listing.regionEn
    ? isArabic(locale)
      ? listing.regionAr
      : listing.regionEn
    : te(listing.emirate as Parameters<typeof te>[0]);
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
  const Icon = CATEGORY_ICONS[listing.category];

  const nf = new Intl.NumberFormat(formatLocale(locale));
  const photoCount = listing.photoCount || listing.photos.length;

  const property = listing.category === "property" ? listing.property : undefined;
  const specs = plate
    ? [tp(`type.${plate.type}`)]
    : property
      ? [
          tpr(`type.${property.type}`),
          ...(property.bedrooms != null
            ? [tpr("bedsCount", { count: property.bedrooms })]
            : []),
          ...(property.bathrooms != null
            ? [tpr("bathsCount", { count: property.bathrooms })]
            : []),
          `${nf.format(property.areaValue)} ${tpr(`unit.${property.areaUnit}`)}`,
        ]
      : [
        new Intl.NumberFormat(formatLocale(locale), {
          useGrouping: false,
          numberingSystem: "latn",
        }).format(listing.year),
        ...(listing.mileageKm != null
          ? [`${nf.format(listing.mileageKm)} ${t("km")}`]
          : []),
      ];
  const sellerType = listing.seller?.type;

  return (
    <div className="group/card relative h-full">
      <Link
        href={`/listings/${listing.slug}`}
        className="block h-full rounded-xl outline-offset-2"
      >
        <article className="flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] duration-200 group-hover/card:border-primary/25 group-hover/card:shadow-raised">
          {/* Photo: one fixed ratio everywhere so grids line up */}
          <div className="relative aspect-[4/3] overflow-hidden bg-muted">
            {plate ? (
              <div className="grid h-full place-items-center bg-[linear-gradient(135deg,var(--surface),var(--secondary))]">
                <PlateBadge
                  {...plate}
                  label={tp("label", {
                    emirate: te(plate.emirate),
                    code: plate.code,
                    number: plate.number,
                  })}
                />
              </div>
            ) : listing.photos[0] ? (
              <Image
                src={listing.photos[0]}
                alt={listing.title}
                fill
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : "auto"}
                sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 85vw"
                className="object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center">
                <Icon
                  className="size-12 text-muted-foreground/50"
                  aria-hidden
                />
                <span className="sr-only">{t("photoPlaceholder")}</span>
              </div>
            )}

            {/* Badges */}
            {(listing.premium ||
              listing.featured ||
              listing.urgent ||
              property) && (
              <div className="absolute start-2.5 top-2.5 flex flex-wrap gap-1.5">
                {property && (
                  <span className="inline-flex h-6 items-center rounded-md bg-background/90 px-2 text-xs font-semibold text-foreground shadow-sm">
                    {property.completionStatus === "off_plan"
                      ? tpr("completion.off_plan")
                      : tpr(`purpose.${property.purpose}`)}
                  </span>
                )}
                {listing.featured && (
                  <span className="inline-flex h-6 items-center rounded-md bg-accent px-2 text-xs font-semibold text-accent-foreground">
                    {t("featured")}
                  </span>
                )}
                {listing.urgent && (
                  <span className="inline-flex h-6 items-center rounded-md bg-destructive px-2 text-xs font-semibold text-white">
                    {t("urgent")}
                  </span>
                )}
              </div>
            )}

            {photoCount > 1 && !plate && (
              <span
                className="absolute start-2.5 bottom-2.5 inline-flex h-6 items-center gap-1 rounded-md bg-black/60 px-2 text-xs font-medium text-white tabular-nums"
                aria-label={t("photos", { count: photoCount })}
              >
                <Camera className="size-3.5" aria-hidden />
                {nf.format(photoCount)}
              </span>
            )}
          </div>

          {/* Body: price first, then title, then specs */}
          <div className="flex flex-1 flex-col p-3.5 sm:p-4">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <PriceDisplay
                // Older "Recently viewed" entries saved before countries existed are in dirhams.
                amount={listing.price ?? listing.priceAed}
                currency={listing.currency ?? "AED"}
                className="font-heading text-lg font-bold text-primary"
              />
              {property?.purpose === "rent" && property.rentFrequency && (
                <span className="text-xs font-medium text-muted-foreground">
                  {tpr(`per.${property.rentFrequency}`)}
                </span>
              )}
              {listing.negotiable && (
                <span className="text-xs font-semibold text-success">
                  {t("negotiable")}
                </span>
              )}
            </div>
            <h3 className="mt-1 line-clamp-1 text-[0.9375rem] font-semibold text-foreground">
              {listing.title}
            </h3>

            <p className="mt-1.5 mb-3 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground tabular-nums">
              {specs.map((s, i) => (
                // The {" "} keeps words apart in text, screen readers and SEO; flex hides it visually.
                <span key={s} className="inline-flex items-center gap-2">
                  {i > 0 && " "}
                  {i > 0 && (
                    <span
                      aria-hidden
                      className="size-1 rounded-full bg-border"
                    />
                  )}
                  {s}
                </span>
              ))}
            </p>

            <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{regionLabel}</span>
              </span>{" "}
              {sellerType && (
                <span className="inline-flex shrink-0 items-center gap-1 font-medium">
                  {sellerType === "dealer" && (
                    <BadgeCheck className="size-3.5 text-primary" aria-hidden />
                  )}
                  {tf(sellerType)}
                </span>
              )}
            </div>
          </div>
        </article>
      </Link>
      <SaveHeart listingId={listing.id} title={listing.title} />
    </div>
  );
}
