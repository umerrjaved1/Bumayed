import type {
  Category,
  DealerProfile,
  FeaturedPromotion,
  Listing,
  ListingImage,
  ListingVideo,
  PromotionType,
  User,
  UserProfile,
  VehicleMake,
  VehicleModel,
  VehicleTrim,
  Emirate,
  City,
} from "@/generated/prisma/client";
import { publicUrlForKey } from "@/lib/storage/local";
import type { CurrencyCode, GccCode } from "@/lib/gcc";
import { readMobileSpecs } from "./mobile-numbers";
import { readPlateSpecs } from "./plates";
import { readPropertySpecs } from "./property";
import {
  CATEGORY_ENUM_TO_CODE,
  type ListingPublicDto,
  type VehicleCategoryCode,
} from "./types";

type ListingRow = Listing & {
  category: Category;
  make: VehicleMake | null;
  model: VehicleModel | null;
  trim: VehicleTrim | null;
  emirate: Emirate;
  city: City;
  images: ListingImage[];
  video: ListingVideo | null;
  promotions: Pick<FeaturedPromotion, "type" | "status" | "endsAt">[];
  seller: User & {
    profile: UserProfile | null;
    dealerProfile: DealerProfile | null;
  };
};

function lower(v: unknown): string | undefined {
  return typeof v === "string" ? v.toLowerCase() : undefined;
}

function activePromo(
  promotions: ListingRow["promotions"],
  type: PromotionType,
): boolean {
  const now = Date.now();
  return promotions.some(
    (p) =>
      p.type === type &&
      p.status === "ACTIVE" &&
      new Date(p.endsAt).getTime() > now,
  );
}

function plateFields(
  specs: Record<string, unknown>,
): Pick<
  ListingPublicDto,
  "plateEmirate" | "plateCode" | "plateNumber" | "plateType"
> {
  const plate = readPlateSpecs(specs);
  return plate
    ? {
        plateEmirate: plate.emirate,
        plateCode: plate.code,
        plateNumber: plate.number,
        plateType: plate.type,
      }
    : {};
}

export function toPublicDto(row: ListingRow): ListingPublicDto {
  const specs = (row.specs ?? {}) as Record<string, unknown>;
  const category = CATEGORY_ENUM_TO_CODE[
    row.category.code
  ] as VehicleCategoryCode;

  const dealer = row.seller.dealerProfile;
  const isDealer = row.seller.role === "DEALER" && !!dealer;
  const phone =
    (row.contactPhone ??
      dealer?.businessPhone ??
      row.seller.profile?.whatsappNumber ??
      row.seller.phone ??
      "").replace(/^\+/, "");
  const whatsapp =
    (row.contactWhatsapp ??
      dealer?.whatsappNumber ??
      row.seller.profile?.whatsappNumber ??
      phone).replace(/^\+/, "");

  return {
    id: row.id,
    slug: row.slug,
    category,
    title: row.title,
    views: row.viewsCount ?? 0,
    price: row.price,
    currency: row.currency as CurrencyCode,
    priceAed: row.priceAed,
    country: row.countryCode as GccCode,
    negotiable: row.negotiable,
    sold: row.status === "SOLD",
    year: row.year ?? 0,
    mileageKm: row.mileageKm,
    make: row.make?.nameEn ?? row.customMake ?? "",
    model: row.model?.nameEn ?? row.customModel ?? "",
    trim: row.trim?.nameEn,
    emirate: row.emirate.code,
    regionEn: row.emirate.nameEn,
    regionAr: row.emirate.nameAr,
    city: row.city.nameEn,
    cityAr: row.city.nameAr,
    condition: (lower(specs.condition) as "new" | "used") ?? "used",
    description: row.description,
    photoCount: row.images.length,
    photos: row.images.map((image) => publicUrlForKey(image.objectKey)),
    videoUrl: row.video?.originalUrl,
    featured: activePromo(row.promotions, "FEATURED"),
    urgent: activePromo(row.promotions, "URGENT"),
    premium: activePromo(row.promotions, "PREMIUM"),
    createdAt: row.createdAt.toISOString(),
    transmission: lower(specs.transmission) as ListingPublicDto["transmission"],
    fuelType: lower(specs.fuelType) as ListingPublicDto["fuelType"],
    regionalSpec: lower(specs.regionalSpec) as ListingPublicDto["regionalSpec"],
    bodyType: typeof specs.bodyType === "string" ? specs.bodyType : undefined,
    colour: typeof specs.colour === "string" ? specs.colour : undefined,
    warranty: typeof specs.warranty === "boolean" ? specs.warranty : undefined,
    engineCc:
      typeof specs.engineCapacityCc === "number"
        ? specs.engineCapacityCc
        : undefined,
    motoType: (lower(specs.motorcycleType) ??
      lower(specs.motoType)) as ListingPublicDto["motoType"],
    boatType: lower(specs.boatType) as ListingPublicDto["boatType"],
    lengthFt: typeof specs.lengthFt === "number" ? specs.lengthFt : undefined,
    engineHours:
      typeof specs.engineHours === "number" ? specs.engineHours : undefined,
    engineType:
      typeof specs.engineType === "string" ? specs.engineType : undefined,
    ...plateFields(specs),
    ...(category === "mobile-numbers"
      ? {
          mobile:
            readMobileSpecs(specs, row.countryCode as GccCode) ?? undefined,
        }
      : {}),
    ...(category === "property"
      ? { property: readPropertySpecs(specs) ?? undefined }
      : {}),
    seller: {
      name: row.seller.profile?.displayName ?? "Seller",
      type: isDealer ? "dealer" : "individual",
      since: row.seller.createdAt.getFullYear(),
      verified: isDealer
        ? dealer?.verificationStatus === "APPROVED"
        : !!row.seller.emailVerifiedAt,
      phone,
      whatsapp,
      // Only real dealers show a business name; an old dealer profile on a
      // non-dealer account (e.g. an admin) must not replace the seller's name.
      dealerName: isDealer ? dealer?.businessName : undefined,
    },
  };
}
