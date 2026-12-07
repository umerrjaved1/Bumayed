import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("next/cache", () => ({
  revalidateTag: () => {},
  unstable_cache: (fn: unknown) => fn,
}));

import {
  areaUnitFor,
  fromSqm,
  isUaeEmirate,
  parsePropertySpecs,
  permitAuthorityFor,
  propertyToSpecs,
  toSqm,
} from "./property";
import { parseListingQuery } from "./query";
import { buildSearchWhere } from "./repository";
import { listingWriteSchema } from "./write-schemas";

const base = {
  category: "property",
  title: "2 bedroom apartment for rent",
  description: "Bright apartment near the metro, chiller free, ready to move in.",
  price: 145000,
  emirateCode: "DXB",
  cityId: "11111111-1111-4111-8111-111111111111",
  specs: {
    propertyPurpose: "rent",
    propertyType: "apartment",
    bedrooms: 2,
    bathrooms: 3,
    areaValue: 1350,
    areaUnit: "sqft",
    rentFrequency: "yearly",
    cheques: 4,
    amenity_balcony: true,
  },
};

const declared = {
  permitNumber: "RERA-2024/118",
  brokerBrn: "12345",
  companyName: "Palm Realty LLC",
  companyOrn: "9876",
};
const withDeclaration = (over: Record<string, unknown> = {}) => ({
  ...base,
  specs: { ...base.specs, ...declared, ...over },
});

describe("property specs", () => {
  it("accepts a rental without make, model, year or mileage", () => {
    expect(listingWriteSchema.safeParse(withDeclaration()).success).toBe(true);
  });

  it("requires the permit, BRN, company and ORN for UAE emirates", () => {
    for (const key of Object.keys(declared)) {
      const specs: Record<string, unknown> = { ...withDeclaration().specs };
      delete specs[key];
      const r = listingWriteSchema.safeParse({ ...base, specs });
      expect(r.success, `${key} should be required`).toBe(false);
    }
    // A blank company name is as good as none.
    expect(
      listingWriteSchema.safeParse(withDeclaration({ companyName: "  " }))
        .success,
    ).toBe(false);
    // The same ad in Dubai, Abu Dhabi or Sharjah is held to the rule.
    for (const emirateCode of ["DXB", "AUH", "SHJ"]) {
      expect(listingWriteSchema.safeParse({ ...base, emirateCode }).success).toBe(
        false,
      );
    }
  });

  it("only asks for the permit elsewhere in the Gulf, not the UAE-only licences", () => {
    expect(
      listingWriteSchema.safeParse({ ...base, emirateCode: "RUH" }).success,
    ).toBe(true);
  });

  it("rejects malformed BRN and ORN numbers", () => {
    const bad = (over: Record<string, unknown>) =>
      listingWriteSchema.safeParse(withDeclaration(over)).success;
    expect(bad({ brokerBrn: "<b>" })).toBe(false);
    expect(bad({ brokerBrn: "12" })).toBe(false);
    expect(bad({ companyOrn: "9 8 7" })).toBe(false);
  });

  it("stores the declaration on the listing specs", () => {
    const r = parsePropertySpecs(withDeclaration().specs, {
      requireDeclaration: true,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(propertyToSpecs(r.value)).toMatchObject(declared);
  });

  it("picks the permit by emirate", () => {
    expect(permitAuthorityFor("DXB")).toBe("DXB");
    expect(permitAuthorityFor("AUH")).toBe("AUH");
    expect(permitAuthorityFor("SHJ")).toBe("other");
    expect(isUaeEmirate("RAK")).toBe(true);
    expect(isUaeEmirate("RUH")).toBe(false);
  });

  it("requires purpose, type and a whole-number size", () => {
    const bad = (specs: Record<string, unknown>) =>
      listingWriteSchema.safeParse(withDeclaration(specs)).success;
    expect(bad({ propertyPurpose: "lease" })).toBe(false);
    expect(bad({ propertyType: "castle" })).toBe(false);
    expect(bad({ areaValue: 0 })).toBe(false);
    expect(bad({ areaValue: 12.5 })).toBe(false);
    expect(bad({ bedrooms: 40 })).toBe(false);
    expect(bad({ permitNumber: "<script>" })).toBe(false);
    expect(bad({ permitNumber: "RERA-2024/118" })).toBe(true);
  });

  it("keeps only the fields that apply to the purpose and type", () => {
    const r = parsePropertySpecs({
      propertyPurpose: "rent",
      propertyType: "land",
      areaValue: 600,
      areaUnit: "sqm",
      bedrooms: 3, // land has no bedrooms
      completionStatus: "off_plan", // off-plan is for sales
      paymentPlan: "60/40",
      rentFrequency: "monthly",
      cheques: 4, // cheques only for yearly rent
      amenity_gym: true,
      amenity_unknown: true,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.bedrooms).toBeUndefined();
    expect(r.value.completionStatus).toBeUndefined();
    expect(r.value.paymentPlan).toBeUndefined();
    expect(r.value.cheques).toBeUndefined();
    expect(r.value.amenities).toEqual(["gym"]);
    const stored = propertyToSpecs(r.value);
    expect(stored).not.toHaveProperty("bedrooms");
    expect(stored).not.toHaveProperty("amenity_unknown");
    expect(stored.areaSqm).toBe(600);
  });

  it("rejects an off-plan handover in the past when saving", () => {
    const specs = {
      propertyPurpose: "sale",
      propertyType: "apartment",
      areaValue: 780,
      completionStatus: "off_plan",
      handoverYear: 2001,
    };
    expect(parsePropertySpecs(specs, { strict: true, currentYear: 2026 })).toEqual({
      ok: false,
      issue: "handoverYear",
    });
    // Old ads still display.
    expect(parsePropertySpecs(specs).ok).toBe(true);
  });

  it("uses sqft in the UAE and sqm elsewhere, converting both ways", () => {
    expect(areaUnitFor("AE")).toBe("sqft");
    expect(areaUnitFor("SA")).toBe("sqm");
    expect(areaUnitFor(undefined)).toBe("sqm");
    expect(toSqm(1076.39, "sqft")).toBeCloseTo(100, 1);
    expect(fromSqm(toSqm(1200, "sqft"), "sqft")).toBe(1200);
  });
});

describe("property search", () => {
  it("parses property filters and drops ones that do not fit the purpose", () => {
    const q = parseListingQuery(
      {
        purpose: "rent",
        propertyType: "villa",
        beds: "7",
        bathsMin: "2",
        areaMin: "3000",
        areaMax: "1000",
        completion: "off_plan",
        rentFrequency: "yearly",
        amenities: "maidRoom,privatePool,nope,maidRoom",
        sort: "mileageAsc",
      },
      "property",
      "AE",
    );
    expect(q).toMatchObject({
      purpose: "rent",
      propertyType: "villa",
      beds: "7",
      bathsMin: 2,
      areaMin: 1000,
      areaMax: 3000,
      completion: undefined,
      rentFrequency: "yearly",
      amenities: ["maidRoom", "privatePool"],
      sort: "newest",
    });
  });

  it("ignores property filters on other categories", () => {
    const q = parseListingQuery({ purpose: "rent", beds: "2" }, "cars");
    expect(q.purpose).toBeUndefined();
    expect(q.beds).toBeUndefined();
  });

  it("compares area in sqm whatever unit the browsed country uses", () => {
    const where = buildSearchWhere(
      parseListingQuery({ areaMin: "1076" }, "property", "AE"),
    );
    expect(JSON.stringify(where)).toContain('"path":["areaSqm"],"gte":99.96');
    const sa = buildSearchWhere(
      parseListingQuery({ areaMin: "100", beds: "7" }, "property", "SA"),
    );
    const json = JSON.stringify(sa);
    expect(json).toContain('"path":["areaSqm"],"gte":100');
    expect(json).toContain('"path":["bedrooms"],"gte":7');
  });
});
