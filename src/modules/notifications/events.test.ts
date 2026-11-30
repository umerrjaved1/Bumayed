import { describe, expect, it, vi } from "vitest";

// Pure helpers only: keep the database and email modules out of the test.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/modules/listings/invalidate", () => ({
  invalidatePublicListings: vi.fn(),
}));

const { listingEventCopy, listingEventHref } = await import("./events");
const { emailText } = await import("./service");

describe("listing notification copy", () => {
  it("says plainly that an approved ad is live, in both languages", () => {
    const c = listingEventCopy("ACTIVE", "Toyota Camry 2021");
    expect(c.titleEn).toBe("Your ad is live: Toyota Camry 2021");
    expect(c.titleAr).toContain("Toyota Camry 2021");
    expect(c.bodyEn).not.toMatch(/ACTIVE/);
    expect(c.bodyAr).not.toMatch(/ACTIVE/);
  });

  it("includes the moderator's reason when an ad is rejected", () => {
    const c = listingEventCopy("REJECTED", "BMW X5", "Photos are blurry");
    expect(c.titleEn).toBe("Your ad was not approved: BMW X5");
    expect(c.bodyEn).toBe(
      "Reason: Photos are blurry. Edit it and resubmit it for review.",
    );
    expect(c.bodyAr).toContain("السبب: Photos are blurry.");
    expect(c.bodyAr).toContain("أعد إرساله");
  });

  it("has a removal message, with or without a reason", () => {
    expect(listingEventCopy("REMOVED", "Ad").titleEn).toBe(
      "Your ad was removed: Ad",
    );
    expect(listingEventCopy("REMOVED", "Ad", "Duplicate").bodyEn).toContain(
      "Reason: Duplicate",
    );
  });

  it("links to the ad, the editor for rejections, or My listings", () => {
    expect(listingEventHref("ACTIVE", "toyota-1")).toBe("/listings/toyota-1");
    expect(listingEventHref("REJECTED", "toyota-1", "abc")).toBe(
      "/dashboard/listings/abc/edit",
    );
    expect(listingEventHref("REMOVED", "toyota-1")).toBe("/dashboard/listings");
    expect(listingEventHref("ACTIVE", null)).toBe("/dashboard/listings");
  });
});

describe("notification email", () => {
  it("contains English, the links and Arabic", () => {
    const text = emailText(listingEventCopy("ACTIVE", "Ad"), {
      href: "/listings/ad-1",
    });
    expect(text).toContain("approved");
    expect(text).toMatch(/Open: https?:\/\/\S+\/en\/listings\/ad-1/);
    expect(text).toMatch(/\/ar\/listings\/ad-1/);
    expect(text).toContain("إعلانك منشور الآن");
  });

  it("omits link lines when there is nothing to open", () => {
    const text = emailText(listingEventCopy("ACTIVE", "Ad"), {});
    expect(text).not.toContain("Open:");
  });
});

describe("payment result copy", () => {
  it("confirms a paid boost by name, in both languages", async () => {
    const { paymentResultCopy } = await import("./events");
    const c = paymentResultCopy("grant", {
      kind: "PROMOTION",
      boostType: "FEATURED",
      listingTitle: "Toyota Camry",
    });
    expect(c.bodyEn).toContain("Featured boost");
    expect(c.bodyEn).toContain("Toyota Camry");
    expect(c.bodyEn).toContain("now active");
    expect(c.bodyAr).toContain("مفعّل");
  });

  it("tells the seller they were not charged when a payment fails", async () => {
    const { paymentResultCopy } = await import("./events");
    expect(paymentResultCopy("mark_failed").bodyEn).toContain("not been charged");
    expect(paymentResultCopy("mark_cancelled").bodyAr).toContain("لم يتم خصم");
  });

  it("names the package for dealer purchases", async () => {
    const { paymentResultCopy } = await import("./events");
    const c = paymentResultCopy("grant", { kind: "PACKAGE", packageName: "Growth" });
    expect(c.bodyEn).toContain("Growth package");
  });
});
