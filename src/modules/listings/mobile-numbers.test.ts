import { describe, expect, it } from "vitest";
import {
  formatMobile,
  formatMobileInternational,
  isValidMobile,
  mobilePatterns,
  mobileSearchDigits,
  mobileToSpecs,
  normalizeMobileNumber,
  readMobileSpecs,
} from "./mobile-numbers";
import { parseListingQuery } from "./query";
import { listingWriteSchema } from "./write-schemas";

const specs = {
  mobileNumber: "501237777",
  mobileOperator: "eand",
  mobilePlan: "postpaid",
  mobileClass: "gold",
};

describe("mobile numbers", () => {
  it("stores the same form however the number is typed", () => {
    for (const typed of [
      "0501237777",
      "050 123 7777",
      "+971 50 123 7777",
      "00971501237777",
      "٠٥٠١٢٣٧٧٧٧",
    ]) {
      expect(normalizeMobileNumber(typed, "AE")).toBe("501237777");
    }
    expect(normalizeMobileNumber("+974 5555 1212", "QA")).toBe("55551212");
  });

  it("accepts only mobile formats of the ad's country", () => {
    expect(isValidMobile("501237777", "AE")).toBe(true);
    expect(isValidMobile("41234567", "AE")).toBe(false); // too short, landline
    expect(isValidMobile("421237777", "AE")).toBe(false); // Abu Dhabi/Dubai landline
    expect(isValidMobile("55551212", "QA")).toBe(true);
    expect(isValidMobile("55551212", "OM")).toBe(false);
    expect(isValidMobile("99887766", "OM")).toBe(true);
  });

  it("writes numbers the local way", () => {
    expect(formatMobile("501237777", "AE")).toBe("050 123 7777");
    expect(formatMobile("36663666", "BH")).toBe("3666 3666");
    expect(formatMobileInternational("501237777", "AE")).toBe(
      "+971 50 123 7777",
    );
  });

  it("finds patterns without counting the UAE network prefix", () => {
    expect(mobilePatterns("557777777", "AE").quad).toBe(true);
    // The 5 of "55" plus "55" is not a triple.
    expect(mobilePatterns("555512049", "AE").triple).toBe(false);
    expect(mobilePatterns("501234509", "AE").sequence).toBe(true);
    expect(mobilePatterns("501907788", "AE").pairs).toBe(true);
    expect(mobilePatterns("501907878", "AE").pairs).toBe(true);
    expect(mobilePatterns("501907777", "AE").pairs).toBe(false);
  });

  it("reads specs only when they fit the country", () => {
    expect(readMobileSpecs(specs, "AE")?.number).toBe("501237777");
    expect(readMobileSpecs(specs, "QA")).toBeNull();
    expect(
      readMobileSpecs({ ...specs, mobileOperator: "stc" }, "AE"),
    ).toBeNull();
    expect(readMobileSpecs({ ...specs, mobileClass: "vip" }, "AE")).toBeNull();
  });

  it("derives the values the filters search on", () => {
    const details = readMobileSpecs(specs, "AE")!;
    expect(mobileToSpecs(details, "AE")).toMatchObject({
      mobilePrefix: "50",
      mobileQuad: true,
      mobileOwnership: true,
    });
  });

  it("parses filters and drops junk", () => {
    const q = parseListingQuery(
      {
        numberContains: "050 12",
        numberEnds: "0007",
        operator: "du",
        numberClass: "nope",
        sort: "yearDesc",
      },
      "mobile-numbers",
    );
    expect(q).toMatchObject({
      numberContains: "5012",
      numberEnds: "0007",
      operator: "du",
      sort: "newest",
    });
    expect(q.numberClass).toBeUndefined();
    expect(mobileSearchDigits("+971 50 123")).toBe("50123");
  });

  it("needs the ownership declaration to save", () => {
    const ad = {
      category: "mobile-numbers",
      title: "du number 055 777 7777",
      description: "A number that is very easy to remember.",
      price: 1000,
      emirateCode: "DXB",
      cityId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      specs: { ...specs, mobileOwnership: true },
    };
    expect(listingWriteSchema.safeParse(ad).success).toBe(true);
    expect(listingWriteSchema.safeParse({ ...ad, specs }).success).toBe(false);
  });
});
