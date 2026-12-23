/**
 * Seed script — repeatable and safe for development.
 * Sample accounts use clearly marked passwords (never for production).
 * Run: npm run db:seed  (or prisma migrate reset)
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { GCC_COUNTRIES } from "../src/lib/gcc";
import { GCC_REGIONS } from "../src/lib/gcc-locations";
import { toAedEquivalent } from "../src/lib/currency";
import { gccByCode, type GccCode } from "../src/lib/gcc";
import {
  formatMobile,
  MOBILE_OPERATORS,
  MOBILE_RULES,
  mobileToSpecs,
  type MobileClass,
  type MobileOperator,
  type MobilePlan,
} from "../src/modules/listings/mobile-numbers";
import {
  ContentStatus,
  DealerVerificationStatus,
  FieldType,
  ListingStatus,
  Prisma,
  PromotionType,
  Role,
  UserStatus,
  VehicleCategory,
  VideoProvider,
} from "../src/generated/prisma/client";

/**
 * Safety: this seed creates dev accounts with known passwords and dozens of
 * dummy ads. Running it on a live database puts all of that back, so it only
 * runs against a local database unless you explicitly allow otherwise.
 * (To add just the Gulf regions to a live database, use
 * scripts/seed-gcc-locations.ts instead.)
 */
function assertSafeTarget() {
  const url = process.env.DATABASE_URL ?? "";
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    /* handled below */
  }
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  if (!local && process.env.ALLOW_SEED_ON_REMOTE !== "1") {
    throw new Error(
      `Refusing to seed a remote database (${host || "unknown host"}). ` +
        "This seed creates dev accounts and dummy ads. " +
        "If you really mean it, set ALLOW_SEED_ON_REMOTE=1.",
    );
  }
}
assertSafeTarget();

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const EMIRATES = [
  { code: "AUH", nameEn: "Abu Dhabi", nameAr: "أبوظبي" },
  { code: "DXB", nameEn: "Dubai", nameAr: "دبي" },
  { code: "SHJ", nameEn: "Sharjah", nameAr: "الشارقة" },
  { code: "AJM", nameEn: "Ajman", nameAr: "عجمان" },
  { code: "UAQ", nameEn: "Umm Al Quwain", nameAr: "أم القيوين" },
  { code: "RAK", nameEn: "Ras Al Khaimah", nameAr: "رأس الخيمة" },
  { code: "FUJ", nameEn: "Fujairah", nameAr: "الفجيرة" },
] as const;

const CITIES: Record<string, { nameEn: string; nameAr: string }[]> = {
  AUH: [
    { nameEn: "Abu Dhabi City", nameAr: "مدينة أبوظبي" },
    { nameEn: "Al Ain", nameAr: "العين" },
  ],
  DXB: [
    { nameEn: "Dubai", nameAr: "دبي" },
    { nameEn: "Jebel Ali", nameAr: "جبل علي" },
  ],
  SHJ: [{ nameEn: "Sharjah City", nameAr: "مدينة الشارقة" }],
  AJM: [{ nameEn: "Ajman City", nameAr: "مدينة عجمان" }],
  UAQ: [{ nameEn: "Umm Al Quwain City", nameAr: "مدينة أم القيوين" }],
  RAK: [{ nameEn: "Ras Al Khaimah City", nameAr: "مدينة رأس الخيمة" }],
  FUJ: [{ nameEn: "Fujairah City", nameAr: "مدينة الفجيرة" }],
};

async function seedLocations() {
  // Countries are reference data for all six. Only the UAE is switched on by
  // default; the others are turned on in the database when ready to launch.
  const countryIds: Record<string, string> = {};
  for (const c of GCC_COUNTRIES) {
    const row = await prisma.country.upsert({
      where: { code: c.code },
      update: { dialCode: c.dial, currency: c.currency },
      create: {
        code: c.code,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        dialCode: c.dial,
        currency: c.currency,
        isActive: c.code === "AE",
      },
    });
    countryIds[c.code] = row.id;
  }

  const upsertCities = async (
    emirateId: string,
    cities: { nameEn: string; nameAr: string }[],
  ) => {
    for (const city of cities) {
      await prisma.city.upsert({
        where: { emirateId_nameEn: { emirateId, nameEn: city.nameEn } },
        update: { nameAr: city.nameAr },
        create: { emirateId, ...city },
      });
    }
  };

  // UAE emirates
  for (const e of EMIRATES) {
    const emirate = await prisma.emirate.upsert({
      where: { code: e.code },
      update: { nameEn: e.nameEn, nameAr: e.nameAr, countryId: countryIds.AE! },
      create: { ...e, countryId: countryIds.AE! },
    });
    await upsertCities(emirate.id, CITIES[e.code] ?? []);
  }

  // The other five countries' regions and main cities
  for (const [countryCode, regions] of Object.entries(GCC_REGIONS)) {
    for (const r of regions) {
      const region = await prisma.emirate.upsert({
        where: { code: r.code },
        update: { nameEn: r.nameEn, nameAr: r.nameAr, countryId: countryIds[countryCode]! },
        create: {
          code: r.code,
          nameEn: r.nameEn,
          nameAr: r.nameAr,
          countryId: countryIds[countryCode]!,
        },
      });
      await upsertCities(region.id, r.cities);
    }
  }
}

async function seedCatalog() {
  const cars = await prisma.category.upsert({
    where: { code: VehicleCategory.CARS },
    update: {},
    create: {
      code: VehicleCategory.CARS,
      nameEn: "Cars",
      nameAr: "سيارات",
      slug: "cars",
      sortOrder: 1,
    },
  });
  const motorcycles = await prisma.category.upsert({
    where: { code: VehicleCategory.MOTORCYCLES },
    update: {},
    create: {
      code: VehicleCategory.MOTORCYCLES,
      nameEn: "Motorcycles",
      nameAr: "دراجات نارية",
      slug: "motorcycles",
      sortOrder: 2,
    },
  });
  const boats = await prisma.category.upsert({
    where: { code: VehicleCategory.BOATS },
    update: {},
    create: {
      code: VehicleCategory.BOATS,
      nameEn: "Boats",
      nameAr: "قوارب",
      slug: "boats",
      sortOrder: 3,
    },
  });
  const plates = await prisma.category.upsert({
    where: { code: VehicleCategory.PLATES },
    update: {},
    create: {
      code: VehicleCategory.PLATES,
      nameEn: "Number plates",
      nameAr: "لوحات أرقام",
      slug: "plates",
      sortOrder: 4,
    },
  });

  const realEstate = await prisma.category.upsert({
    where: { code: VehicleCategory.REAL_ESTATE },
    update: {},
    create: {
      code: VehicleCategory.REAL_ESTATE,
      nameEn: "Real estate",
      nameAr: "عقارات",
      slug: "property",
      sortOrder: 5,
    },
  });
  const mobileNumbers = await prisma.category.upsert({
    where: { code: VehicleCategory.MOBILE_NUMBERS },
    update: {},
    create: {
      code: VehicleCategory.MOBILE_NUMBERS,
      nameEn: "Mobile numbers",
      nameAr: "أرقام الهواتف",
      slug: "mobile-numbers",
      sortOrder: 6,
    },
  });
  // Admin-visible field list; the rules themselves live in src/modules/listings/property.ts.
  for (const [i, f] of [
    { key: "propertyPurpose", labelEn: "Purpose", labelAr: "الغرض", fieldType: FieldType.SELECT, optionsJson: ["sale", "rent"], isRequired: true },
    { key: "propertyType", labelEn: "Property type", labelAr: "نوع العقار", fieldType: FieldType.SELECT, optionsJson: ["apartment", "villa", "townhouse", "penthouse", "duplex", "hotel_apartment", "floor", "office", "shop", "showroom", "warehouse", "building", "labour_camp", "land", "farm", "chalet", "rest_house"], isRequired: true },
    { key: "bedrooms", labelEn: "Bedrooms", labelAr: "غرف النوم", fieldType: FieldType.NUMBER },
    { key: "bathrooms", labelEn: "Bathrooms", labelAr: "الحمامات", fieldType: FieldType.NUMBER },
    { key: "areaSqm", labelEn: "Area (sqm)", labelAr: "المساحة (م²)", fieldType: FieldType.NUMBER, isRequired: true },
    { key: "furnishing", labelEn: "Furnishing", labelAr: "التأثيث", fieldType: FieldType.SELECT, optionsJson: ["furnished", "semi_furnished", "unfurnished"] },
    { key: "completionStatus", labelEn: "Completion", labelAr: "حالة الإنجاز", fieldType: FieldType.SELECT, optionsJson: ["ready", "off_plan"] },
    { key: "rentFrequency", labelEn: "Rent paid", labelAr: "دفع الإيجار", fieldType: FieldType.SELECT, optionsJson: ["yearly", "monthly", "weekly", "daily"] },
    { key: "ownership", labelEn: "Ownership", labelAr: "التملك", fieldType: FieldType.SELECT, optionsJson: ["freehold", "leasehold", "gcc_nationals", "citizens_only"] },
    { key: "permitNumber", labelEn: "Advertising permit", labelAr: "رقم ترخيص الإعلان", fieldType: FieldType.TEXT, isFilterable: false },
  ].entries()) {
    const field = { isFilterable: true, isRequired: false, ...f, sortOrder: i + 1 };
    await prisma.categoryField.upsert({
      where: { categoryId_key: { categoryId: realEstate.id, key: f.key } },
      update: field,
      create: { categoryId: realEstate.id, ...field },
    });
  }

  // Plates have no makes/models; their identity lives in these specs.
  for (const f of [
    {
      key: "plateEmirate",
      labelEn: "Issuing emirate",
      labelAr: "الإمارة المصدرة",
      fieldType: FieldType.SELECT,
      optionsJson: ["AUH", "DXB", "SHJ", "AJM", "UAQ", "RAK", "FUJ"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 1,
    },
    {
      key: "plateCode",
      labelEn: "Plate code",
      labelAr: "رمز اللوحة",
      fieldType: FieldType.TEXT,
      isFilterable: true,
      isRequired: true,
      sortOrder: 2,
    },
    {
      key: "plateNumber",
      labelEn: "Plate number",
      labelAr: "رقم اللوحة",
      fieldType: FieldType.TEXT,
      isFilterable: true,
      isRequired: true,
      sortOrder: 3,
    },
    {
      key: "plateType",
      labelEn: "Plate type",
      labelAr: "نوع اللوحة",
      fieldType: FieldType.SELECT,
      optionsJson: ["private", "motorcycle", "classic"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 4,
    },
  ]) {
    await prisma.categoryField.upsert({
      where: { categoryId_key: { categoryId: plates.id, key: f.key } },
      update: f,
      create: { categoryId: plates.id, ...f },
    });
  }

  const carFields = [
    {
      key: "regionalSpec",
      labelEn: "Regional specification",
      labelAr: "المواصفات الإقليمية",
      fieldType: FieldType.SELECT,
      optionsJson: ["GCC", "AMERICAN", "EUROPEAN", "JAPANESE"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 1,
    },
    {
      key: "bodyType",
      labelEn: "Body type",
      labelAr: "نوع الهيكل",
      fieldType: FieldType.SELECT,
      optionsJson: ["Sedan", "SUV", "Coupe", "Hatchback", "Pickup", "Van"],
      isFilterable: true,
      isRequired: false,
      sortOrder: 2,
    },
    {
      key: "transmission",
      labelEn: "Transmission",
      labelAr: "ناقل الحركة",
      fieldType: FieldType.SELECT,
      optionsJson: ["AUTOMATIC", "MANUAL"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 3,
    },
    {
      key: "fuelType",
      labelEn: "Fuel type",
      labelAr: "نوع الوقود",
      fieldType: FieldType.SELECT,
      optionsJson: ["PETROL", "DIESEL", "HYBRID", "ELECTRIC"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 4,
    },
    {
      key: "colour",
      labelEn: "Colour",
      labelAr: "اللون",
      fieldType: FieldType.TEXT,
      isFilterable: false,
      isRequired: false,
      sortOrder: 5,
    },
    {
      key: "condition",
      labelEn: "Condition",
      labelAr: "الحالة",
      fieldType: FieldType.SELECT,
      optionsJson: ["NEW", "USED"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 6,
    },
    {
      key: "warranty",
      labelEn: "Warranty",
      labelAr: "ضمان",
      fieldType: FieldType.BOOLEAN,
      isFilterable: false,
      isRequired: false,
      sortOrder: 7,
    },
  ];

  for (const f of carFields) {
    await prisma.categoryField.upsert({
      where: { categoryId_key: { categoryId: cars.id, key: f.key } },
      update: f,
      create: { categoryId: cars.id, ...f },
    });
  }

  for (const f of [
    {
      key: "engineCapacityCc",
      labelEn: "Engine capacity (cc)",
      labelAr: "سعة المحرك (سم³)",
      fieldType: FieldType.NUMBER,
      isFilterable: true,
      isRequired: true,
      sortOrder: 1,
    },
    {
      key: "motorcycleType",
      labelEn: "Motorcycle type",
      labelAr: "نوع الدراجة",
      fieldType: FieldType.SELECT,
      optionsJson: ["sport", "cruiser", "touring", "adventure", "scooter"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 2,
    },
    {
      key: "condition",
      labelEn: "Condition",
      labelAr: "الحالة",
      fieldType: FieldType.SELECT,
      optionsJson: ["NEW", "USED"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 3,
    },
  ]) {
    await prisma.categoryField.upsert({
      where: { categoryId_key: { categoryId: motorcycles.id, key: f.key } },
      update: f,
      create: { categoryId: motorcycles.id, ...f },
    });
  }

  for (const f of [
    {
      key: "boatType",
      labelEn: "Boat type",
      labelAr: "نوع القارب",
      fieldType: FieldType.SELECT,
      optionsJson: ["yacht", "fishing", "speedboat", "jetski", "sailboat"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 1,
    },
    {
      key: "lengthFt",
      labelEn: "Length (ft)",
      labelAr: "الطول (قدم)",
      fieldType: FieldType.NUMBER,
      isFilterable: true,
      isRequired: true,
      sortOrder: 2,
    },
    {
      key: "engineHours",
      labelEn: "Engine hours",
      labelAr: "ساعات المحرك",
      fieldType: FieldType.NUMBER,
      isFilterable: true,
      isRequired: false,
      sortOrder: 3,
    },
    {
      key: "engineType",
      labelEn: "Engine type",
      labelAr: "نوع المحرك",
      fieldType: FieldType.TEXT,
      isFilterable: false,
      isRequired: false,
      sortOrder: 4,
    },
    {
      key: "condition",
      labelEn: "Condition",
      labelAr: "الحالة",
      fieldType: FieldType.SELECT,
      optionsJson: ["NEW", "USED"],
      isFilterable: true,
      isRequired: true,
      sortOrder: 5,
    },
  ]) {
    await prisma.categoryField.upsert({
      where: { categoryId_key: { categoryId: boats.id, key: f.key } },
      update: f,
      create: { categoryId: boats.id, ...f },
    });
  }

  // Top UAE makes (import-friendly — admin can expand later)
  async function ensureMake(
    categoryId: string,
    slug: string,
    nameEn: string,
    nameAr: string | null,
    models: { slug: string; nameEn: string; trims?: string[] }[],
  ) {
    const make = await prisma.vehicleMake.upsert({
      where: { categoryId_slug: { categoryId, slug } },
      update: { nameEn, nameAr, isActive: true },
      create: { categoryId, slug, nameEn, nameAr },
    });
    for (const m of models) {
      const model = await prisma.vehicleModel.upsert({
        where: { makeId_slug: { makeId: make.id, slug: m.slug } },
        update: { nameEn: m.nameEn },
        create: { makeId: make.id, slug: m.slug, nameEn: m.nameEn },
      });
      for (const trim of m.trims ?? []) {
        await prisma.vehicleTrim.upsert({
          where: { modelId_nameEn: { modelId: model.id, nameEn: trim } },
          update: {},
          create: { modelId: model.id, nameEn: trim },
        });
      }
    }
    return make;
  }

  const nissan = await ensureMake(cars.id, "nissan", "Nissan", "نيسان", [
    { slug: "patrol", nameEn: "Patrol", trims: ["Platinum", "SE", "XE"] },
    { slug: "altima", nameEn: "Altima", trims: ["SV", "SL"] },
  ]);
  const toyota = await ensureMake(cars.id, "toyota", "Toyota", "تويوتا", [
    { slug: "land-cruiser", nameEn: "Land Cruiser", trims: ["GXR", "VXR"] },
    { slug: "camry", nameEn: "Camry", trims: ["SE", "XLE"] },
  ]);
  const mercedes = await ensureMake(
    cars.id,
    "mercedes-benz",
    "Mercedes-Benz",
    "مرسيدس-بنز",
    [{ slug: "g-class", nameEn: "G-Class", trims: ["G 63 AMG"] }],
  );
  await ensureMake(cars.id, "bmw", "BMW", "بي إم دبليو", [
    { slug: "x5", nameEn: "X5", trims: ["xDrive40i"] },
  ]);
  await ensureMake(cars.id, "lexus", "Lexus", "لكزس", [
    { slug: "lx", nameEn: "LX", trims: ["570", "600"] },
  ]);

  const harley = await ensureMake(
    motorcycles.id,
    "harley-davidson",
    "Harley-Davidson",
    null,
    [{ slug: "fat-boy", nameEn: "Fat Boy", trims: ["114"] }],
  );
  await ensureMake(motorcycles.id, "yamaha", "Yamaha", "ياماها", [
    { slug: "r1", nameEn: "YZF-R1" },
    { slug: "mt-07", nameEn: "MT-07" },
  ]);

  const yamahaBoat = await ensureMake(boats.id, "yamaha", "Yamaha", "ياماها", [
    { slug: "waverunner", nameEn: "WaveRunner", trims: ["FX Cruiser"] },
  ]);
  const gulfCraft = await ensureMake(
    boats.id,
    "gulf-craft",
    "Gulf Craft",
    "غلف كرافت",
    [{ slug: "majesty-62", nameEn: "Majesty 62" }],
  );

  return {
    cars,
    motorcycles,
    boats,
    plates,
    realEstate,
    mobileNumbers,
    nissan,
    toyota,
    mercedes,
    harley,
    yamahaBoat,
    gulfCraft,
  };
}

async function seedCommercialDraft() {
  // DRAFT placeholders — client to confirm (REQUIREMENTS_ANALYSIS Q-2/Q-3)
  for (const row of [
    { type: PromotionType.FEATURED, priceAed: 99, durationDays: 7 },
    { type: PromotionType.PREMIUM, priceAed: 149, durationDays: 15 },
    { type: PromotionType.URGENT, priceAed: 49, durationDays: 3 },
  ]) {
    // Only create: once an admin edits a price in the panel, re-seeding must not undo it.
    await prisma.promotionPrice.upsert({
      where: { type: row.type },
      update: {},
      create: row,
    });
  }

  const packages = [
    {
      name: "Basic",
      nameAr: "أساسي",
      priceAed: 299,
      validityDays: 30,
      monthlyListingQuota: null as number | null,
      featuredSlots: 2,
      sortOrder: 1,
    },
    {
      name: "Growth",
      nameAr: "نمو",
      priceAed: 699,
      validityDays: 30,
      monthlyListingQuota: null,
      featuredSlots: 8,
      sortOrder: 2,
    },
    {
      name: "Pro",
      nameAr: "احترافي",
      priceAed: 1499,
      validityDays: 30,
      monthlyListingQuota: null,
      featuredSlots: 20,
      sortOrder: 3,
    },
  ];
  for (const p of packages) {
    const existing = await prisma.package.findFirst({ where: { name: p.name } });
    if (existing) {
      await prisma.package.update({ where: { id: existing.id }, data: p });
    } else {
      await prisma.package.create({ data: p });
    }
  }
}

async function seedContentDraft() {
  for (const page of [
    {
      slug: "about",
      titleEn: "About Bumayed",
      titleAr: "عن بوميّد",
      bodyEn: "DRAFT — About content pending client approval.",
      bodyAr: "مسودة — محتوى من نحن بانتظار موافقة العميل.",
    },
    {
      slug: "faq",
      titleEn: "FAQ",
      titleAr: "الأسئلة الشائعة",
      bodyEn: "DRAFT — FAQ pending client approval.",
      bodyAr: "مسودة — الأسئلة الشائعة بانتظار موافقة العميل.",
    },
    {
      slug: "terms",
      titleEn: "Terms & Conditions",
      titleAr: "الشروط والأحكام",
      bodyEn: "DRAFT — Terms pending client approval.",
      bodyAr: "مسودة — الشروط بانتظار موافقة العميل.",
    },
    {
      slug: "privacy",
      titleEn: "Privacy Policy",
      titleAr: "سياسة الخصوصية",
      bodyEn: "DRAFT — Privacy policy pending client approval.",
      bodyAr: "مسودة — سياسة الخصوصية بانتظار موافقة العميل.",
    },
    {
      slug: "contact",
      titleEn: "Contact",
      titleAr: "اتصل بنا",
      bodyEn: "DRAFT — Contact details pending client approval.",
      bodyAr: "مسودة — بيانات الاتصال بانتظار موافقة العميل.",
    },
  ]) {
    await prisma.contentPage.upsert({
      where: { slug: page.slug },
      update: { ...page, status: ContentStatus.DRAFT },
      create: { ...page, status: ContentStatus.DRAFT },
    });
  }
}

/** Dev-only sample users — password hashes are placeholders, not real credentials. */
async function seedUsersAndListings(catalog: Awaited<ReturnType<typeof seedCatalog>>) {
  const dxb = await prisma.emirate.findUniqueOrThrow({ where: { code: "DXB" } });
  const auh = await prisma.emirate.findUniqueOrThrow({ where: { code: "AUH" } });
  const shj = await prisma.emirate.findUniqueOrThrow({ where: { code: "SHJ" } });
  const rak = await prisma.emirate.findUniqueOrThrow({ where: { code: "RAK" } });

  const dubaiCity = await prisma.city.findFirstOrThrow({
    where: { emirateId: dxb.id, nameEn: "Dubai" },
  });
  const abuDhabiCity = await prisma.city.findFirstOrThrow({
    where: { emirateId: auh.id, nameEn: "Abu Dhabi City" },
  });
  const sharjahCity = await prisma.city.findFirstOrThrow({
    where: { emirateId: shj.id },
  });
  const rakCity = await prisma.city.findFirstOrThrow({
    where: { emirateId: rak.id },
  });

  const dealer = await prisma.user.upsert({
    where: { email: "dealer.dev@bumayed.local" },
    update: {},
    create: {
      email: "dealer.dev@bumayed.local",
      phone: "+971501112233",
      // DEV ONLY — bcrypt placeholder string, not a real usable password
      // DEV ONLY password: DevPassword123!
      passwordHash:
        "$2b$12$FbLIkgl4A4fDYSxB7fcVhucvXtS7HSI5HsAi.ON6Qo5M4p3p5TiUa",
      role: Role.DEALER,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: "Khalid M.",
          emirateId: dxb.id,
          cityId: dubaiCity.id,
          whatsappNumber: "+971501112233",
        },
      },
      dealerProfile: {
        create: {
          businessName: "Emirates Premium Motors",
          slug: "emirates-premium-motors",
          businessPhone: "+971501112233",
          businessEmail: "dealer.dev@bumayed.local",
          whatsappNumber: "+971501112233",
          emirateId: dxb.id,
          cityId: dubaiCity.id,
          description: "DEV SAMPLE dealer — verified for local testing.",
          verificationStatus: DealerVerificationStatus.APPROVED,
          verifiedAt: new Date(),
        },
      },
    },
  });

  const individual = await prisma.user.upsert({
    where: { email: "seller.dev@bumayed.local" },
    update: {},
    create: {
      email: "seller.dev@bumayed.local",
      phone: "+971509998877",
      // DEV ONLY password: DevPassword123!
      passwordHash:
        "$2b$12$FbLIkgl4A4fDYSxB7fcVhucvXtS7HSI5HsAi.ON6Qo5M4p3p5TiUa",
      role: Role.INDIVIDUAL,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: "Ahmed R.",
          emirateId: auh.id,
          cityId: abuDhabiCity.id,
          whatsappNumber: "+971509998877",
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: "admin.dev@bumayed.local" },
    update: { role: Role.SUPER_ADMIN, status: UserStatus.ACTIVE },
    create: {
      email: "admin.dev@bumayed.local",
      phone: "+971500000001",
      // DEV ONLY password: DevPassword123!
      passwordHash:
        "$2b$12$FbLIkgl4A4fDYSxB7fcVhucvXtS7HSI5HsAi.ON6Qo5M4p3p5TiUa",
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: "Super Admin",
          emirateId: dxb.id,
          cityId: dubaiCity.id,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: "moderator.dev@bumayed.local" },
    update: { role: Role.MODERATOR, status: UserStatus.ACTIVE },
    create: {
      email: "moderator.dev@bumayed.local",
      phone: "+971500000002",
      // DEV ONLY password: DevPassword123!
      passwordHash:
        "$2b$12$FbLIkgl4A4fDYSxB7fcVhucvXtS7HSI5HsAi.ON6Qo5M4p3p5TiUa",
      role: Role.MODERATOR,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: "Moderator Dev",
          emirateId: dxb.id,
          cityId: dubaiCity.id,
        },
      },
    },
  });

  const patrol = await prisma.vehicleModel.findFirstOrThrow({
    where: { makeId: catalog.nissan.id, slug: "patrol" },
    include: { trims: true },
  });
  const landCruiser = await prisma.vehicleModel.findFirstOrThrow({
    where: { makeId: catalog.toyota.id, slug: "land-cruiser" },
    include: { trims: true },
  });
  const gClass = await prisma.vehicleModel.findFirstOrThrow({
    where: { makeId: catalog.mercedes.id, slug: "g-class" },
    include: { trims: true },
  });
  const fatBoy = await prisma.vehicleModel.findFirstOrThrow({
    where: { makeId: catalog.harley.id, slug: "fat-boy" },
    include: { trims: true },
  });
  const waverunner = await prisma.vehicleModel.findFirstOrThrow({
    where: { makeId: catalog.yamahaBoat.id, slug: "waverunner" },
    include: { trims: true },
  });
  const majesty = await prisma.vehicleModel.findFirstOrThrow({
    where: { makeId: catalog.gulfCraft.id, slug: "majesty-62" },
  });

  type SeedListing = {
    slug: string;
    sellerId: string;
    categoryId: string;
    title: string;
    description: string;
    priceAed: number;
    negotiable?: boolean;
    makeId: string;
    modelId: string;
    trimId?: string;
    year: number;
    mileageKm: number | null;
    emirateId: string;
    cityId: string;
    specs: Prisma.InputJsonValue;
    video?: { provider: VideoProvider; originalUrl: string; embedUrl?: string };
  };

  const samples: SeedListing[] = [
    {
      slug: "nissan-patrol-platinum-2023",
      sellerId: dealer.id,
      categoryId: catalog.cars.id,
      title: "Nissan Patrol Platinum V8",
      description:
        "GCC-spec Nissan Patrol Platinum in excellent condition. Full service history at the agency, single owner, no accidents.",
      priceAed: 245000,
      makeId: catalog.nissan.id,
      modelId: patrol.id,
      trimId: patrol.trims.find((t) => t.nameEn === "Platinum")?.id,
      year: 2023,
      mileageKm: 18500,
      emirateId: dxb.id,
      cityId: dubaiCity.id,
      specs: {
        regionalSpec: "GCC",
        bodyType: "SUV",
        transmission: "AUTOMATIC",
        fuelType: "PETROL",
        colour: "White",
        condition: "USED",
        warranty: true,
      },
      video: {
        provider: VideoProvider.YOUTUBE,
        originalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      },
    },
    {
      slug: "toyota-land-cruiser-gxr-2022",
      sellerId: dealer.id,
      categoryId: catalog.cars.id,
      title: "Toyota Land Cruiser GXR",
      description: "Well-maintained Land Cruiser GXR, agency maintained, clean title.",
      priceAed: 189000,
      negotiable: true,
      makeId: catalog.toyota.id,
      modelId: landCruiser.id,
      trimId: landCruiser.trims.find((t) => t.nameEn === "GXR")?.id,
      year: 2022,
      mileageKm: 42000,
      emirateId: auh.id,
      cityId: abuDhabiCity.id,
      specs: {
        regionalSpec: "GCC",
        bodyType: "SUV",
        transmission: "AUTOMATIC",
        fuelType: "PETROL",
        colour: "Pearl White",
        condition: "USED",
        warranty: false,
      },
    },
    {
      slug: "mercedes-g63-amg-2024",
      sellerId: dealer.id,
      categoryId: catalog.cars.id,
      title: "Mercedes-Benz G 63 AMG",
      description: "Nearly new G 63 AMG with low mileage. Night package, Burmester sound.",
      priceAed: 615000,
      makeId: catalog.mercedes.id,
      modelId: gClass.id,
      trimId: gClass.trims[0]?.id,
      year: 2024,
      mileageKm: 5500,
      emirateId: dxb.id,
      cityId: dubaiCity.id,
      specs: {
        regionalSpec: "EUROPEAN",
        bodyType: "SUV",
        transmission: "AUTOMATIC",
        fuelType: "PETROL",
        colour: "Obsidian Black",
        condition: "USED",
        warranty: true,
      },
    },
    {
      slug: "harley-fat-boy-114-2021",
      sellerId: individual.id,
      categoryId: catalog.motorcycles.id,
      title: "Harley-Davidson Fat Boy 114",
      description: "Cruiser in great shape. Milwaukee-Eight 114, Vance & Hines exhaust.",
      priceAed: 78000,
      makeId: catalog.harley.id,
      modelId: fatBoy.id,
      trimId: fatBoy.trims[0]?.id,
      year: 2021,
      mileageKm: 9300,
      emirateId: shj.id,
      cityId: sharjahCity.id,
      specs: {
        engineCapacityCc: 1868,
        motorcycleType: "cruiser",
        condition: "USED",
      },
    },
    {
      slug: "yamaha-waverunner-fx-2022",
      sellerId: individual.id,
      categoryId: catalog.boats.id,
      title: "Yamaha WaveRunner FX Cruiser",
      description: "Jet ski ready for the season. Fresh service, cover included.",
      priceAed: 52000,
      negotiable: true,
      makeId: catalog.yamahaBoat.id,
      modelId: waverunner.id,
      trimId: waverunner.trims[0]?.id,
      year: 2022,
      mileageKm: null,
      emirateId: rak.id,
      cityId: rakCity.id,
      specs: {
        boatType: "jetski",
        lengthFt: 12,
        engineHours: 120,
        engineType: "4-stroke",
        condition: "USED",
      },
    },
    {
      slug: "gulf-craft-majesty-62-2020",
      sellerId: dealer.id,
      categoryId: catalog.boats.id,
      title: "Gulf Craft Majesty 62",
      description: "Luxury motor yacht, UAE-built. Full options, berth available separately.",
      priceAed: 2350000,
      makeId: catalog.gulfCraft.id,
      modelId: majesty.id,
      year: 2020,
      mileageKm: null,
      emirateId: dxb.id,
      cityId: dubaiCity.id,
      specs: {
        boatType: "yacht",
        lengthFt: 62,
        engineHours: 980,
        engineType: "Twin diesel",
        condition: "USED",
      },
    },
  ];

  for (const s of samples) {
    const listing = await prisma.listing.upsert({
      where: { slug: s.slug },
      update: {
        title: s.title,
        description: s.description,
        priceAed: s.priceAed,
        price: s.priceAed,
        negotiable: s.negotiable ?? false,
        year: s.year,
        mileageKm: s.mileageKm,
        specs: s.specs,
        status: ListingStatus.ACTIVE,
        approvedAt: new Date(),
        contactPhone:
          s.sellerId === dealer.id ? "+971501112233" : "+971509998877",
        contactWhatsapp:
          s.sellerId === dealer.id ? "+971501112233" : "+971509998877",
      },
      create: {
        sellerId: s.sellerId,
        categoryId: s.categoryId,
        status: ListingStatus.ACTIVE,
        title: s.title,
        slug: s.slug,
        description: s.description,
        priceAed: s.priceAed,
        price: s.priceAed,
        negotiable: s.negotiable ?? false,
        makeId: s.makeId,
        modelId: s.modelId,
        trimId: s.trimId,
        year: s.year,
        mileageKm: s.mileageKm,
        emirateId: s.emirateId,
        cityId: s.cityId,
        specs: s.specs,
        approvedAt: new Date(),
        submittedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        contactPhone:
          s.sellerId === dealer.id ? "+971501112233" : "+971509998877",
        contactWhatsapp:
          s.sellerId === dealer.id ? "+971501112233" : "+971509998877",
        images: {
          create: [
            {
              objectKey: `seed/${s.slug}/1.jpg`,
              sortOrder: 0,
              isPrimary: true,
              mime: "image/jpeg",
            },
          ],
        },
        video: s.video
          ? {
              create: {
                provider: s.video.provider,
                originalUrl: s.video.originalUrl,
                embedUrl: s.video.embedUrl,
              },
            }
          : undefined,
      },
    });

    // Featured promotions for a couple of listings
    if (
      s.slug === "nissan-patrol-platinum-2023" ||
      s.slug === "gulf-craft-majesty-62-2020"
    ) {
      const existing = await prisma.featuredPromotion.findFirst({
        where: {
          listingId: listing.id,
          type: PromotionType.FEATURED,
          status: "ACTIVE",
        },
      });
      if (!existing) {
        await prisma.featuredPromotion.create({
          data: {
            listingId: listing.id,
            type: PromotionType.FEATURED,
            endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }
  }

  // One pending listing for Phase 6 moderation queue
  const pendingSlug = "pending-toyota-camry-2021-moderation";
  const existingPending = await prisma.listing.findUnique({
    where: { slug: pendingSlug },
  });
  if (!existingPending) {
    const camry = await prisma.vehicleModel.findFirst({
      where: { makeId: catalog.toyota.id, slug: "camry" },
    });
    await prisma.listing.create({
      data: {
        sellerId: individual.id,
        categoryId: catalog.cars.id,
        status: ListingStatus.PENDING,
        title: "Toyota Camry 2021 — pending review",
        slug: pendingSlug,
        description:
          "DEV SAMPLE pending listing for moderation queue testing.",
        priceAed: 65000,
        price: 65000,
        makeId: catalog.toyota.id,
        modelId: camry?.id,
        year: 2021,
        mileageKm: 48000,
        emirateId: auh.id,
        cityId: abuDhabiCity.id,
        specs: {
          regionalSpec: "GCC",
          bodyType: "Sedan",
          transmission: "AUTOMATIC",
          fuelType: "PETROL",
          condition: "USED",
        },
        contactPhone: "+971509998877",
        submittedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
    });
  }

  console.log("Seeded DEV sample accounts:");
  console.log("  admin.dev@bumayed.local     (role: SUPER_ADMIN) — DEV ONLY");
  console.log("  moderator.dev@bumayed.local (role: MODERATOR) — DEV ONLY");
  console.log("  dealer.dev@bumayed.local    (role: DEALER) — DEV ONLY");
  console.log("  seller.dev@bumayed.local    (role: INDIVIDUAL) — DEV ONLY");
}

// Plates have no make/model pool, so they are seeded by seedPlateListings().
// Real estate has no make/model pool either: see seedPropertyListings().
const BULK_COUNTS: Record<
  Exclude<VehicleCategory, "PLATES" | "REAL_ESTATE" | "MOBILE_NUMBERS">,
  number
> = {
  CARS: 45,
  MOTORCYCLES: 18,
  BOATS: 15,
};

const CAR_SPECS = ["GCC", "GCC", "GCC", "AMERICAN", "EUROPEAN", "JAPANESE"] as const;
const CAR_COLOURS = ["White", "Black", "Silver", "Pearl White", "Grey", "Blue"];
const MOTO_TYPES = ["sport", "cruiser", "touring", "adventure", "scooter"] as const;
const BOAT_TYPES = ["yacht", "fishing", "speedboat", "jetski", "sailboat"] as const;
const FUELS = ["PETROL", "PETROL", "DIESEL", "HYBRID", "ELECTRIC"] as const;

/** Extra development ads so browse, filters, and pagination have real volume. */
async function seedBulkListings() {
  const dealer = await prisma.user.findUniqueOrThrow({
    where: { email: "dealer.dev@bumayed.local" },
  });
  const individual = await prisma.user.findUniqueOrThrow({
    where: { email: "seller.dev@bumayed.local" },
  });
  const cities = await prisma.city.findMany({
    where: { emirate: { country: { code: "AE" } } },
    include: { emirate: true },
  });
  const models = await prisma.vehicleModel.findMany({
    where: { make: { isActive: true } },
    include: {
      trims: true,
      make: { include: { category: true } },
    },
    orderBy: [{ make: { slug: "asc" } }, { slug: "asc" }],
  });

  let created = 0;
  for (const category of Object.values(VehicleCategory)) {
    if (category === VehicleCategory.PLATES ||
      category === VehicleCategory.REAL_ESTATE ||
      category === VehicleCategory.MOBILE_NUMBERS
    )
      continue;
    const pool = models.filter((m) => m.make.category.code === category);
    if (pool.length === 0) continue;
    const count = BULK_COUNTS[category];

    for (let i = 0; i < count; i++) {
      const model = pool[i % pool.length]!;
      const trim = model.trims[i % Math.max(model.trims.length, 1)];
      const city = cities[i % cities.length]!;
      const year = 2016 + (i % 10);
      const isNew = i % 9 === 0;
      const seller = i % 3 === 0 ? individual : dealer;
      const slug = `bulk-${category.toLowerCase()}-${String(i + 1).padStart(2, "0")}`;
      const title = `${model.make.nameEn} ${model.nameEn}${trim ? ` ${trim.nameEn}` : ""} ${year}`;
      const status =
        i % 15 === 0
          ? ListingStatus.PENDING
          : i % 13 === 0
            ? ListingStatus.SOLD
            : ListingStatus.ACTIVE;
      const priceAed =
        category === VehicleCategory.BOATS
          ? 28000 + i * 95000
          : category === VehicleCategory.MOTORCYCLES
            ? 12000 + i * 6500
            : 42000 + ((i * 37) % 80) * 8500;
      const specs: Prisma.InputJsonValue =
        category === VehicleCategory.CARS
          ? {
              regionalSpec: CAR_SPECS[i % CAR_SPECS.length],
              bodyType: /patrol|land-cruiser|g-class|x5|lx/i.test(model.slug)
                ? "SUV"
                : "Sedan",
              transmission: i % 7 === 0 ? "MANUAL" : "AUTOMATIC",
              fuelType: FUELS[i % FUELS.length],
              colour: CAR_COLOURS[i % CAR_COLOURS.length],
              condition: isNew ? "NEW" : "USED",
              warranty: i % 2 === 0,
            }
          : category === VehicleCategory.MOTORCYCLES
            ? {
                engineCapacityCc: 300 + (i % 8) * 200,
                motorcycleType: MOTO_TYPES[i % MOTO_TYPES.length],
                condition: isNew ? "NEW" : "USED",
              }
            : {
                boatType: BOAT_TYPES[i % BOAT_TYPES.length],
                lengthFt: 12 + (i % 12) * 5,
                engineHours: isNew ? 0 : 80 + i * 35,
                engineType: i % 2 === 0 ? "4-stroke" : "Twin diesel",
                condition: isNew ? "NEW" : "USED",
              };

      const listing = await prisma.listing.upsert({
        where: { slug },
        update: {
          title,
          priceAed,
          price: priceAed,
          year,
          status,
          specs,
          mileageKm:
            category === VehicleCategory.BOATS
              ? null
              : isNew
                ? 0
                : 4000 + i * 3200,
        },
        create: {
          sellerId: seller.id,
          categoryId: model.make.categoryId,
          status,
          title,
          slug,
          description: `DEV SAMPLE. ${title} listed in ${city.emirate.nameEn}. Full service history available on request.`,
          priceAed,
          price: priceAed,
          negotiable: i % 3 === 0,
          makeId: model.makeId,
          modelId: model.id,
          trimId: trim?.id,
          year,
          mileageKm:
            category === VehicleCategory.BOATS
              ? null
              : isNew
                ? 0
                : 4000 + i * 3200,
          emirateId: city.emirateId,
          cityId: city.id,
          specs,
          viewsCount: 12 + i * 7,
          contactPhone: seller.id === dealer.id ? "+971501112233" : "+971509998877",
          contactWhatsapp:
            seller.id === dealer.id ? "+971501112233" : "+971509998877",
          submittedAt: new Date(Date.now() - i * 3_600_000),
          approvedAt: status === ListingStatus.ACTIVE ? new Date() : null,
          soldAt: status === ListingStatus.SOLD ? new Date() : null,
          expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
          createdAt: new Date(Date.now() - i * 3_600_000),
          images: {
            create: [
              {
                objectKey: `seed/${slug}/1.jpg`,
                sortOrder: 0,
                isPrimary: true,
                mime: "image/jpeg",
              },
            ],
          },
        },
      });

      await prisma.listingImage.updateMany({
        where: { listingId: listing.id, isPrimary: true },
        data: { objectKey: `seed/${slug}/1.jpg` },
      });

      if (status === ListingStatus.ACTIVE && i % 6 === 1) {
        const existing = await prisma.featuredPromotion.findFirst({
          where: {
            listingId: listing.id,
            type: PromotionType.FEATURED,
            status: "ACTIVE",
          },
        });
        if (!existing) {
          await prisma.featuredPromotion.create({
            data: {
              listingId: listing.id,
              type: PromotionType.FEATURED,
              endsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            },
          });
        }
      }
      created += 1;
    }
  }

  console.log(`Seeded ${created} bulk dummy listings.`);
}

const PLATE_SAMPLES: {
  emirate: "AUH" | "DXB" | "SHJ" | "AJM" | "UAQ" | "RAK" | "FUJ";
  code: string;
  number: string;
  type: "private" | "motorcycle" | "classic";
  priceAed: number;
  negotiable?: boolean;
}[] = [
  { emirate: "AUH", code: "1", number: "7", type: "private", priceAed: 5_200_000 },
  { emirate: "DXB", code: "A", number: "9", type: "private", priceAed: 3_100_000, negotiable: true },
  { emirate: "DXB", code: "B", number: "88", type: "private", priceAed: 410_000 },
  { emirate: "AUH", code: "12", number: "555", type: "private", priceAed: 145_000, negotiable: true },
  { emirate: "SHJ", code: "3", number: "1000", type: "private", priceAed: 78_000 },
  { emirate: "DXB", code: "Z", number: "7777", type: "private", priceAed: 52_000, negotiable: true },
  { emirate: "AJM", code: "A", number: "22", type: "private", priceAed: 96_000 },
  { emirate: "RAK", code: "D", number: "123", type: "private", priceAed: 18_500 },
  { emirate: "UAQ", code: "X", number: "5", type: "private", priceAed: 240_000, negotiable: true },
  { emirate: "FUJ", code: "K", number: "99", type: "private", priceAed: 31_000 },
  { emirate: "DXB", code: "M", number: "77", type: "motorcycle", priceAed: 14_000 },
  { emirate: "AUH", code: "7", number: "4321", type: "classic", priceAed: 9_800 },
];

const PLATE_BULK_COUNT = 27;
const PLATE_EMIRATE_CODES = ["AUH", "DXB", "SHJ", "AJM", "UAQ", "RAK", "FUJ"] as const;
const PLATE_BULK_CODES = [
  "A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M",
  "N", "P", "R", "S", "T", "V", "W", "X", "Y", "Z", "1", "5", "7", "AA", "50",
];
const PLATE_BULK_TYPES = ["private", "private", "private", "motorcycle", "classic"] as const;

/** Extra plates so the plates browse page, digit filter, and emirate filter have volume. */
function buildBulkPlates(): typeof PLATE_SAMPLES {
  const taken = new Set(PLATE_SAMPLES.map((p) => `${p.emirate}|${p.code}|${p.number}`));
  const out: typeof PLATE_SAMPLES = [];
  let i = 0;
  while (out.length < PLATE_BULK_COUNT && i < 400) {
    const emirate = PLATE_EMIRATE_CODES[i % PLATE_EMIRATE_CODES.length]!;
    const code = PLATE_BULK_CODES[i % PLATE_BULK_CODES.length]!;
    const digits = (i % 5) + 1;
    const number = String((i * 137 + 17) % 10 ** digits).padStart(digits, "0").replace(/^0+/, "") || "1";
    const sized = number.length === digits ? number : number.padStart(digits, "1").slice(-digits);
    const key = `${emirate}|${code}|${sized}`;
    i += 1;
    if (taken.has(key) || !/^\d{1,5}$/.test(sized)) continue;
    taken.add(key);
    const type = PLATE_BULK_TYPES[out.length % PLATE_BULK_TYPES.length]!;
    const bases = [1_450_000, 185_000, 42_000, 14_500, 6_400];
    const steps = [180_000, 12_000, 3_200, 900, 350];
    out.push({
      emirate,
      code,
      number: sized,
      type,
      priceAed: bases[digits - 1]! + (out.length % 6) * steps[digits - 1]!,
      negotiable: out.length % 3 === 0,
    });
  }
  return out;
}

/** Sample number-plate ads (no photos: the site draws the plate itself). */
async function seedPlateListings(catalog: Awaited<ReturnType<typeof seedCatalog>>) {
  const dealer = await prisma.user.findUniqueOrThrow({
    where: { email: "dealer.dev@bumayed.local" },
  });
  const individual = await prisma.user.findUniqueOrThrow({
    where: { email: "seller.dev@bumayed.local" },
  });
  const cities = await prisma.city.findMany({
    where: { emirate: { country: { code: "AE" } } },
    include: { emirate: true },
  });
  const names: Record<string, string> = {
    AUH: "Abu Dhabi",
    DXB: "Dubai",
    SHJ: "Sharjah",
    AJM: "Ajman",
    UAQ: "Umm Al Quwain",
    RAK: "Ras Al Khaimah",
    FUJ: "Fujairah",
  };

  const plates = [...PLATE_SAMPLES, ...buildBulkPlates()];
  for (const [i, p] of plates.entries()) {
    const city = cities.find((c) => c.emirate.code === p.emirate);
    if (!city) continue;
    const seller = i % 3 === 0 ? individual : dealer;
    const slug = `plate-${p.emirate.toLowerCase()}-${p.code.toLowerCase()}-${p.number}`;
    const title = `${names[p.emirate]} plate ${p.code} ${p.number}`;
    const specs: Prisma.InputJsonValue = {
      plateEmirate: p.emirate,
      plateCode: p.code,
      plateNumber: p.number,
      plateType: p.type,
      plateDigits: p.number.length,
    };
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: { title, priceAed: p.priceAed, price: p.priceAed, specs, status: ListingStatus.ACTIVE },
      create: {
        sellerId: seller.id,
        categoryId: catalog.plates.id,
        status: ListingStatus.ACTIVE,
        title,
        slug,
        description: `DEV SAMPLE. ${names[p.emirate]} ${p.type} number plate ${p.code} ${p.number}. Transfer handled through the licensing authority; ownership papers ready.`,
        priceAed: p.priceAed,
        price: p.priceAed,
        negotiable: p.negotiable ?? false,
        year: null,
        mileageKm: null,
        emirateId: city.emirateId,
        cityId: city.id,
        specs,
        viewsCount: 20 + i * 11,
        contactPhone: seller.id === dealer.id ? "+971501112233" : "+971509998877",
        contactWhatsapp:
          seller.id === dealer.id ? "+971501112233" : "+971509998877",
        submittedAt: new Date(Date.now() - i * 5_400_000),
        approvedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        createdAt: new Date(Date.now() - i * 5_400_000),
      },
    });
    if (i % 4 === 1) {
      const existing = await prisma.featuredPromotion.findFirst({
        where: { listingId: listing.id, type: PromotionType.FEATURED, status: "ACTIVE" },
      });
      if (!existing) {
        await prisma.featuredPromotion.create({
          data: {
            listingId: listing.id,
            type: PromotionType.FEATURED,
            endsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }
  }
  console.log(`Seeded ${plates.length} number-plate listings.`);
}

/** Extra numbers so every country, class and pattern filter has something to show. */
function buildBulkNumbers() {
  // Endings and prices follow the class, from most to least sought after.
  const tiers: [MobileClass, string[], number][] = [
    ["diamond", ["0000000", "5555555", "9999999"], 250_000],
    ["platinum", ["7770000", "1112222", "8888000"], 55_000],
    ["gold", ["4567890", "1234321", "7007007"], 12_000],
    ["silver", ["2405050", "3019090", "6142424"], 2_500],
    ["regular", ["4829173", "7361528", "9047362"], 400],
  ];
  return GCC_COUNTRIES.flatMap((c, ci) => {
    const { prefixes, operators } = MOBILE_RULES[c.code];
    return Array.from({ length: 10 }, (_, i) => {
      const [numberClass, endings, priceAed] = tiers[i % tiers.length]!;
      const prefix = prefixes[(i + ci) % prefixes.length]!;
      const ending = endings[(ci + Math.floor(i / tiers.length)) % endings.length]!;
      const own = c.nationalLength - prefix.length;
      // Longer than the ending in some countries: fill with a repeated digit.
      const number = prefix + ending.padStart(own, String((i % 8) + 1)).slice(-own);
      const price = Math.max(50, Math.round(priceAed / c.aedPerUnit / 50) * 50);
      const plan: MobilePlan = i % 2 ? "prepaid" : "postpaid";
      return [c.code, number, operators[i % operators.length]!, plan, numberClass, price] as const;
    });
  });
}

/** Sample mobile-number ads for every GCC country (no photos: the site draws the card). */
async function seedMobileNumberListings(
  catalog: Awaited<ReturnType<typeof seedCatalog>>,
) {
  const dealer = await prisma.user.findUniqueOrThrow({
    where: { email: "dealer.dev@bumayed.local" },
  });
  const samples: [GccCode, string, MobileOperator, MobilePlan, MobileClass, number][] = [
    ["AE", "501234567", "eand", "postpaid", "gold", 18_000],
    ["AE", "557777777", "du", "postpaid", "diamond", 450_000],
    ["AE", "543330000", "eand", "prepaid", "platinum", 65_000],
    ["AE", "521117788", "du", "prepaid", "silver", 3_500],
    ["AE", "585004004", "virgin", "prepaid", "regular", 900],
    ["AE", "506666000", "eand", "postpaid", "platinum", 72_000],
    ["SA", "505555123", "stc", "postpaid", "platinum", 40_000],
    ["SA", "541234000", "mobily", "prepaid", "gold", 9_000],
    ["QA", "55551212", "ooredoo", "postpaid", "gold", 14_000],
    ["KW", "99990000", "zain", "postpaid", "diamond", 3_000],
    ["BH", "36663666", "batelco", "prepaid", "gold", 600],
    ["OM", "99887766", "omantel", "postpaid", "silver", 350],
  ];
  const cities = await prisma.city.findMany({
    include: { emirate: { include: { country: true } } },
    orderBy: { nameEn: "asc" },
  });
  let count = 0;
  const all = [...samples, ...buildBulkNumbers()];
  for (const [i, [country, number, operator, plan, numberClass, price]] of all.entries()) {
    const local = cities.filter((c) => c.emirate.country.code === country);
    const city = local[i % local.length];
    if (!city) continue;
    const slug = `mobile-${country.toLowerCase()}-${number}`;
    const title = `${MOBILE_OPERATORS[operator].en} number ${formatMobile(number, country)}`;
    const money = {
      price,
      priceAed: toAedEquivalent(price, gccByCode(country)!.currency),
    };
    const specs: Prisma.InputJsonValue = mobileToSpecs(
      { number, operator, plan, numberClass },
      country,
    );
    await prisma.listing.upsert({
      where: { slug },
      update: { title, specs, status: ListingStatus.ACTIVE, ...money },
      create: {
        sellerId: dealer.id,
        categoryId: catalog.mobileNumbers.id,
        status: ListingStatus.ACTIVE,
        title,
        slug,
        description: `DEV SAMPLE. ${title}. Registered to the seller; ownership transfer at the operator's store.`,
        currency: gccByCode(country)!.currency,
        countryCode: country,
        ...money,
        negotiable: i % 3 === 0,
        emirateId: city.emirateId,
        cityId: city.id,
        specs,
        contactPhone: "+971501112233",
        contactWhatsapp: "+971501112233",
        submittedAt: new Date(Date.now() - i * 5_400_000),
        approvedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        createdAt: new Date(Date.now() - i * 5_400_000),
      },
    });
    count += 1;
  }
  console.log(`Seeded ${count} mobile-number listings.`);
}

const GCC_BULK_COUNTS = { cars: 12, motorcycles: 6, boats: 4 } as const;
const GCC_PHOTO_POOL = { cars: 45, motorcycles: 18, boats: 15 } as const;
const GCC_PHONES: Record<string, string> = {
  SA: "+966501112233",
  QA: "+97455112233",
  KW: "+96550112233",
  BH: "+97336112233",
  OM: "+96892112233",
};

/** Reuse a Creative Commons photo already saved under public/seed-photos. */
function stockPhotoKey(category: keyof typeof GCC_PHOTO_POOL, index: number) {
  const n = (index % GCC_PHOTO_POOL[category]) + 1;
  return `seed/bulk-${category}-${String(n).padStart(2, "0")}/1.jpg`;
}

async function ensureStockPhoto(listingId: string, objectKey: string) {
  const existing = await prisma.listingImage.findFirst({
    where: { listingId, isPrimary: true },
  });
  if (!existing) {
    await prisma.listingImage.create({
      data: {
        listingId,
        objectKey,
        sortOrder: 0,
        isPrimary: true,
        mime: "image/jpeg",
      },
    });
    return;
  }
  if (existing.objectKey !== objectKey) {
    await prisma.listingImage.update({
      where: { id: existing.id },
      data: { objectKey, mime: "image/jpeg" },
    });
  }
}

/** DEV SAMPLE ads in the other five countries, one set per vehicle category, with stock photos. */
async function seedGccListings(catalog: Awaited<ReturnType<typeof seedCatalog>>) {
  const dealer = await prisma.user.findUniqueOrThrow({
    where: { email: "dealer.dev@bumayed.local" },
  });
  const named = [
    { country: "SA", region: "RUH", city: "Riyadh", make: catalog.toyota, title: "Toyota Land Cruiser GXR 2022", price: 215000, phone: "+966501112233", year: 2022, km: 41000 },
    { country: "SA", region: "MKK", city: "Jeddah", make: catalog.nissan, title: "Nissan Patrol Platinum 2023", price: 285000, phone: "+966501112244", year: 2023, km: 18000 },
    { country: "QA", region: "DOH", city: "Doha", make: catalog.toyota, title: "Toyota Land Cruiser VXR 2021", price: 235000, phone: "+97455112233", year: 2021, km: 56000 },
    { country: "KW", region: "HAW", city: "Salmiya", make: catalog.nissan, title: "Nissan Patrol Titanium 2022", price: 14500, phone: "+96550112233", year: 2022, km: 33000 },
    { country: "BH", region: "BHC", city: "Manama", make: catalog.toyota, title: "Toyota Camry 2023", price: 5800, phone: "+97336112233", year: 2023, km: 12000 },
    { country: "OM", region: "MCT", city: "Muscat", make: catalog.nissan, title: "Nissan Patrol 2021", price: 9800, phone: "+96892112233", year: 2021, km: 61000 },
  ];

  for (const [i, x] of named.entries()) {
    const country = GCC_COUNTRIES.find((c) => c.code === x.country)!;
    const slug = `sample-${x.country.toLowerCase()}-${x.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const region = await prisma.emirate.findUniqueOrThrow({ where: { code: x.region } });
    const city = await prisma.city.findFirstOrThrow({
      where: { emirateId: region.id, nameEn: x.city },
    });
    const model = await prisma.vehicleModel.findFirst({ where: { makeId: x.make.id } });
    const priceAed = toAedEquivalent(x.price, country.currency);
    const photo = stockPhotoKey("cars", i);
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: { price: x.price, currency: country.currency, priceAed, countryCode: x.country },
      create: {
        sellerId: dealer.id,
        categoryId: catalog.cars.id,
        status: ListingStatus.ACTIVE,
        title: x.title,
        slug,
        description: `DEV SAMPLE. ${x.title} in ${x.city}. Priced in ${country.currency}.`,
        price: x.price,
        currency: country.currency,
        priceAed,
        countryCode: x.country,
        makeId: x.make.id,
        modelId: model?.id,
        year: x.year,
        mileageKm: x.km,
        emirateId: region.id,
        cityId: city.id,
        specs: {
          regionalSpec: "GCC",
          bodyType: "SUV",
          transmission: "AUTOMATIC",
          fuelType: "PETROL",
          colour: "White",
          condition: "USED",
          warranty: false,
        },
        approvedAt: new Date(),
        submittedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        contactPhone: x.phone,
        contactWhatsapp: x.phone,
      },
    });
    await ensureStockPhoto(listing.id, photo);
  }

  const models = await prisma.vehicleModel.findMany({
    where: { make: { isActive: true } },
    include: { trims: true, make: { include: { category: true } } },
    orderBy: [{ make: { slug: "asc" } }, { slug: "asc" }],
  });
  const countries = GCC_COUNTRIES.filter((c) => c.code !== "AE");
  let created = named.length;

  for (const [countryIndex, country] of countries.entries()) {
    const cities = await prisma.city.findMany({
      where: { emirate: { country: { code: country.code } } },
      include: { emirate: true },
    });
    if (cities.length === 0) continue;
    const phone = GCC_PHONES[country.code] ?? dealer.id;

    for (const category of ["cars", "motorcycles", "boats"] as const) {
      const code =
        category === "cars"
          ? VehicleCategory.CARS
          : category === "motorcycles"
            ? VehicleCategory.MOTORCYCLES
            : VehicleCategory.BOATS;
      const pool = models.filter((m) => m.make.category.code === code);
      if (pool.length === 0) continue;
      const count = GCC_BULK_COUNTS[category];

      for (let i = 0; i < count; i++) {
        const model = pool[i % pool.length]!;
        const trim = model.trims[i % Math.max(model.trims.length, 1)];
        const city = cities[(i + countryIndex) % cities.length]!;
        const year = 2017 + (i % 9);
        const isNew = i % 8 === 0;
        const slug = `gcc-${country.code.toLowerCase()}-${category}-${String(i + 1).padStart(2, "0")}`;
        const title = `${model.make.nameEn} ${model.nameEn}${trim ? ` ${trim.nameEn}` : ""} ${year}`;
        const priceAed =
          category === "boats"
            ? 45000 + i * 120000
            : category === "motorcycles"
              ? 14000 + i * 8000
              : 55000 + ((i * 17 + countryIndex * 5) % 40) * 9000;
        const price = Math.max(1, Math.round(priceAed / country.aedPerUnit));
        const specs: Prisma.InputJsonValue =
          category === "cars"
            ? {
                regionalSpec: "GCC",
                bodyType: /patrol|land-cruiser|g-class|x5|lx/i.test(model.slug) ? "SUV" : "Sedan",
                transmission: i % 6 === 0 ? "MANUAL" : "AUTOMATIC",
                fuelType: FUELS[i % FUELS.length],
                colour: CAR_COLOURS[i % CAR_COLOURS.length],
                condition: isNew ? "NEW" : "USED",
                warranty: i % 2 === 0,
              }
            : category === "motorcycles"
              ? {
                  engineCapacityCc: 300 + (i % 8) * 200,
                  motorcycleType: MOTO_TYPES[i % MOTO_TYPES.length],
                  condition: isNew ? "NEW" : "USED",
                }
              : {
                  boatType: BOAT_TYPES[i % BOAT_TYPES.length],
                  lengthFt: 12 + (i % 10) * 6,
                  engineHours: isNew ? 0 : 90 + i * 40,
                  engineType: i % 2 === 0 ? "4-stroke" : "Twin diesel",
                  condition: isNew ? "NEW" : "USED",
                };
        const photo = stockPhotoKey(category, i + countryIndex * 3);
        const listing = await prisma.listing.upsert({
          where: { slug },
          update: {
            title,
            price,
            currency: country.currency,
            priceAed,
            countryCode: country.code,
            year,
            specs,
            status: ListingStatus.ACTIVE,
          },
          create: {
            sellerId: dealer.id,
            categoryId: model.make.categoryId,
            status: ListingStatus.ACTIVE,
            title,
            slug,
            description: `DEV SAMPLE. ${title} listed in ${city.nameEn}. Priced in ${country.currency}.`,
            price,
            currency: country.currency,
            priceAed,
            countryCode: country.code,
            negotiable: i % 3 === 0,
            makeId: model.makeId,
            modelId: model.id,
            trimId: trim?.id,
            year,
            mileageKm: category === "boats" ? null : isNew ? 0 : 5000 + i * 2800,
            emirateId: city.emirateId,
            cityId: city.id,
            specs,
            viewsCount: 8 + i * 5,
            contactPhone: phone,
            contactWhatsapp: phone,
            submittedAt: new Date(Date.now() - i * 7_200_000),
            approvedAt: new Date(),
            expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
            createdAt: new Date(Date.now() - i * 7_200_000),
          },
        });
        await ensureStockPhoto(listing.id, photo);
        created += 1;
      }
    }
  }

  console.log(`Seeded ${created} sample ads in the other GCC countries.`);
}


/**
 * Sample property ads across the GCC: sales and rentals, homes, offices and
 * land, in each country's currency and area unit (sqft in the UAE, sqm elsewhere).
 */
type PropertySample = {
  country: string;
  region: string;
  city: string;
  purpose: "sale" | "rent";
  type: string;
  beds?: number;
  baths?: number;
  area: number;
  plot?: number;
  price: number;
  title: string;
  furnishing?: string;
  ownership?: string;
  rentFrequency?: string;
  cheques?: number;
  billsIncluded?: boolean;
  offPlan?: { handoverYear: number; paymentPlan: string; developer: string };
  amenities: string[];
  permit?: string;
};

const PROPERTY_SAMPLES: PropertySample[] = [
  { country: "AE", region: "DXB", city: "Dubai", purpose: "rent", type: "apartment", beds: 2, baths: 3, area: 1350, price: 145000, title: "2 bedroom apartment for rent in Dubai Marina", furnishing: "furnished", rentFrequency: "yearly", cheques: 4, amenities: ["balcony", "sharedPool", "gym", "coveredParking", "seaView"], permit: "7123456789" },
  { country: "AE", region: "DXB", city: "Dubai", purpose: "sale", type: "villa", beds: 5, baths: 6, area: 6200, plot: 8500, price: 7800000, title: "5 bedroom villa for sale in Arabian Ranches", furnishing: "unfurnished", ownership: "freehold", amenities: ["maidRoom", "driverRoom", "privatePool", "privateGarden", "majlis", "centralAc"], permit: "7198765432" },
  { country: "AE", region: "DXB", city: "Dubai", purpose: "sale", type: "apartment", beds: 1, baths: 2, area: 780, price: 1350000, title: "Off-plan 1 bedroom in Business Bay, 60/40 plan", furnishing: "unfurnished", ownership: "freehold", offPlan: { handoverYear: 2028, paymentPlan: "60/40", developer: "Sample Developer" }, amenities: ["balcony", "gym", "sharedPool"], permit: "7111222333" },
  { country: "AE", region: "AUH", city: "Abu Dhabi City", purpose: "rent", type: "villa", beds: 4, baths: 5, area: 4200, plot: 5000, price: 230000, title: "4 bedroom villa for rent on Saadiyat Island", furnishing: "semi_furnished", rentFrequency: "yearly", cheques: 2, amenities: ["maidRoom", "privateGarden", "sharedPool", "beachAccess"], permit: "20240012345" },
  { country: "AE", region: "SHJ", city: "Sharjah City", purpose: "rent", type: "apartment", beds: 0, baths: 1, area: 450, price: 3200, title: "Furnished studio for monthly rent in Al Nahda", furnishing: "furnished", rentFrequency: "monthly", billsIncluded: true, amenities: ["centralAc", "elevator", "security"] },
  { country: "AE", region: "DXB", city: "Jebel Ali", purpose: "rent", type: "warehouse", area: 12000, price: 420000, title: "Warehouse for rent in Jebel Ali Free Zone", rentFrequency: "yearly", cheques: 4, amenities: ["security"] },
  { country: "SA", region: "RUH", city: "Riyadh", purpose: "sale", type: "villa", beds: 6, baths: 7, area: 450, plot: 375, price: 2650000, title: "فيلا للبيع في حي النرجس، الرياض", furnishing: "unfurnished", ownership: "citizens_only", amenities: ["majlis", "maidRoom", "driverRoom", "roofTerrace", "basement"], permit: "7200123456" },
  { country: "SA", region: "MKK", city: "Jeddah", purpose: "rent", type: "apartment", beds: 3, baths: 2, area: 160, price: 55000, title: "3 bedroom apartment for rent in Al Shati, Jeddah", furnishing: "unfurnished", rentFrequency: "yearly", amenities: ["elevator", "coveredParking", "kitchenAppliances"], permit: "7200654321" },
  { country: "SA", region: "RUH", city: "Riyadh", purpose: "rent", type: "rest_house", beds: 2, baths: 2, area: 1200, price: 900, title: "استراحة للإيجار اليومي شمال الرياض", rentFrequency: "daily", amenities: ["privatePool", "majlis", "kidsPlayArea"] },
  { country: "QA", region: "DOH", city: "Doha", purpose: "sale", type: "apartment", beds: 2, baths: 3, area: 140, price: 1850000, title: "2 bedroom apartment for sale at The Pearl", furnishing: "furnished", ownership: "freehold", amenities: ["balcony", "seaView", "sharedPool", "gym", "beachAccess"] },
  { country: "QA", region: "DOH", city: "Doha", purpose: "rent", type: "office", area: 220, price: 28000, title: "Fitted office for rent in West Bay", furnishing: "semi_furnished", rentFrequency: "monthly", amenities: ["elevator", "coveredParking", "security"] },
  { country: "KW", region: "HAW", city: "Salmiya", purpose: "rent", type: "apartment", beds: 3, baths: 3, area: 180, price: 650, title: "3 bedroom sea-view apartment for rent in Salmiya", furnishing: "unfurnished", rentFrequency: "monthly", amenities: ["seaView", "balcony", "maidRoom", "elevator"] },
  { country: "KW", region: "HAW", city: "Salmiya", purpose: "rent", type: "chalet", beds: 4, baths: 3, area: 600, price: 120, title: "Beach chalet for daily rent near Salmiya", rentFrequency: "daily", amenities: ["privatePool", "beachAccess", "kidsPlayArea"] },
  { country: "BH", region: "BHC", city: "Manama", purpose: "sale", type: "apartment", beds: 2, baths: 2, area: 125, price: 98000, title: "2 bedroom freehold apartment in Juffair", furnishing: "furnished", ownership: "freehold", amenities: ["gym", "sharedPool", "balcony"], permit: "RERA-2024-1187" },
  { country: "OM", region: "MCT", city: "Muscat", purpose: "sale", type: "townhouse", beds: 3, baths: 4, area: 260, plot: 300, price: 145000, title: "3 bedroom townhouse in Al Mouj (ITC freehold)", furnishing: "unfurnished", ownership: "freehold", amenities: ["privateGarden", "sharedPool", "beachAccess", "maidRoom"] },
  { country: "OM", region: "MCT", city: "Muscat", purpose: "sale", type: "land", area: 600, price: 42000, title: "Residential land for sale in Al Ansab", ownership: "citizens_only", amenities: [] },
];

async function seedPropertyListings(catalog: Awaited<ReturnType<typeof seedCatalog>>) {
  const dealer = await prisma.user.findUniqueOrThrow({
    where: { email: "dealer.dev@bumayed.local" },
  });
  const individual = await prisma.user.findUniqueOrThrow({
    where: { email: "seller.dev@bumayed.local" },
  });
  let created = 0;
  for (const [i, x] of PROPERTY_SAMPLES.entries()) {
    const country = GCC_COUNTRIES.find((c) => c.code === x.country)!;
    const region = await prisma.emirate.findUnique({ where: { code: x.region } });
    if (!region) continue;
    const city = await prisma.city.findFirst({
      where: { emirateId: region.id, nameEn: x.city },
    });
    if (!city) continue;
    const unit = x.country === "AE" ? "sqft" : "sqm";
    const toSqm = (v: number) =>
      Math.round((unit === "sqft" ? v / 10.7639 : v) * 100) / 100;
    const specs: Record<string, string | number | boolean> = {
      propertyPurpose: x.purpose,
      propertyType: x.type,
      areaValue: x.area,
      areaUnit: unit,
      areaSqm: toSqm(x.area),
    };
    if (x.beds != null) specs.bedrooms = x.beds;
    if (x.baths != null) specs.bathrooms = x.baths;
    if (x.plot != null) {
      specs.plotValue = x.plot;
      specs.plotSqm = toSqm(x.plot);
    }
    if (x.furnishing) specs.furnishing = x.furnishing;
    if (x.purpose === "sale") {
      specs.completionStatus = x.offPlan ? "off_plan" : "ready";
      if (x.ownership) specs.ownership = x.ownership;
      if (x.offPlan) {
        specs.handoverYear = x.offPlan.handoverYear;
        specs.paymentPlan = x.offPlan.paymentPlan;
        specs.developer = x.offPlan.developer;
      }
    } else {
      specs.rentFrequency = x.rentFrequency ?? "yearly";
      if (x.cheques != null) specs.cheques = x.cheques;
      if (x.billsIncluded != null) specs.billsIncluded = x.billsIncluded;
    }
    if (x.permit) specs.permitNumber = x.permit;
    for (const a of x.amenities) specs[`amenity_${a}`] = true;

    const seller = i % 3 === 0 ? individual : dealer;
    const slug = `property-${x.country.toLowerCase()}-${String(i + 1).padStart(2, "0")}`;
    const priceAed = toAedEquivalent(x.price, country.currency);
    const phone =
      x.country === "AE"
        ? seller.id === dealer.id
          ? "+971501112233"
          : "+971509998877"
        : GCC_PHONES[x.country]!;
    await prisma.listing.upsert({
      where: { slug },
      update: {
        title: x.title,
        price: x.price,
        currency: country.currency,
        priceAed,
        countryCode: x.country,
        specs,
      },
      create: {
        sellerId: seller.id,
        categoryId: catalog.realEstate.id,
        status: ListingStatus.ACTIVE,
        title: x.title,
        slug,
        description: `DEV SAMPLE. ${x.title}. Viewing by appointment; contact the advertiser for the floor plan and service charges.`,
        price: x.price,
        currency: country.currency,
        priceAed,
        countryCode: x.country,
        negotiable: i % 2 === 0,
        year: null,
        mileageKm: null,
        emirateId: region.id,
        cityId: city.id,
        specs,
        viewsCount: 15 + i * 9,
        contactPhone: phone,
        contactWhatsapp: phone,
        submittedAt: new Date(Date.now() - i * 4_000_000),
        approvedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        createdAt: new Date(Date.now() - i * 4_000_000),
      },
    });
    created += 1;
  }
  console.log(`Seeded ${created} property listings.`);
}

async function main() {
  console.log("Seeding Bumayed…");
  await seedLocations();
  const catalog = await seedCatalog();
  await seedCommercialDraft();
  await seedContentDraft();
  await seedUsersAndListings(catalog);
  await seedBulkListings();
  await seedPlateListings(catalog);
  await seedMobileNumberListings(catalog);
  await seedGccListings(catalog);
  await seedPropertyListings(catalog);
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
