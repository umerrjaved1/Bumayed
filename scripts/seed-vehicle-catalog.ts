/**
 * Adds a large catalog of makes and models for cars, motorcycles and boats.
 * Safe on any database, any number of times: it only inserts missing makes and
 * models (matched by slug, then by name) and never touches listings.
 *
 * Run: npx tsx scripts/seed-vehicle-catalog.ts   (uses DATABASE_URL)
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, VehicleCategory } from "../src/generated/prisma/client";
import {
  BOAT_CATALOG,
  CAR_CATALOG,
  MOTORCYCLE_CATALOG,
  type CatalogEntry,
} from "../src/lib/vehicle-catalog";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

async function seedCategory(code: VehicleCategory, entries: CatalogEntry[]) {
  const category = await prisma.category.findUniqueOrThrow({ where: { code } });
  let makes = 0;
  let models = 0;

  for (const [nameEn, nameAr, modelList] of entries) {
    const slug = slugify(nameEn);
    const make = await prisma.vehicleMake.upsert({
      where: { categoryId_slug: { categoryId: category.id, slug } },
      update: { isActive: true, ...(nameAr ? { nameAr } : {}) },
      create: { categoryId: category.id, slug, nameEn, nameAr },
    });
    makes++;

    const existing = await prisma.vehicleModel.findMany({
      where: { makeId: make.id },
      select: { slug: true, nameEn: true },
    });
    const taken = new Set(existing.map((m) => m.slug));
    const names = new Set(existing.map((m) => m.nameEn.toLowerCase()));

    const toCreate: { makeId: string; slug: string; nameEn: string }[] = [];
    for (const raw of modelList.split(",")) {
      const name = raw.trim();
      const mSlug = slugify(name);
      if (!name || !mSlug || taken.has(mSlug) || names.has(name.toLowerCase())) {
        continue;
      }
      taken.add(mSlug);
      names.add(name.toLowerCase());
      toCreate.push({ makeId: make.id, slug: mSlug, nameEn: name });
    }
    if (toCreate.length) {
      await prisma.vehicleModel.createMany({ data: toCreate, skipDuplicates: true });
      models += toCreate.length;
    }
  }
  console.log(`${code}: ${makes} makes checked, ${models} new models added`);
}

async function main() {
  await seedCategory(VehicleCategory.CARS, CAR_CATALOG);
  await seedCategory(VehicleCategory.MOTORCYCLES, MOTORCYCLE_CATALOG);
  await seedCategory(VehicleCategory.BOATS, BOAT_CATALOG);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
