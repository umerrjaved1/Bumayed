import { describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";

const updateListing = vi.fn();

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("./repository", () => ({
  findListingById: vi.fn(async () => ({
    id: "draft-1",
    sellerId: "owner",
    status: "DRAFT",
    submittedAt: null,
    category: { code: "CAR" },
  })),
  updateListing,
}));

const { runSellerAction } = await import("./seller-service");

describe("submitting a draft", () => {
  it("is refused for anyone but its owner, and changes nothing", async () => {
    for (const role of [Role.INDIVIDUAL, Role.SUPER_ADMIN]) {
      await expect(
        runSellerAction({
          user: { id: "someone-else", role },
          listingId: "draft-1",
          action: "submit",
        }),
      ).rejects.toThrow("FORBIDDEN");
    }
    expect(updateListing).not.toHaveBeenCalled();
  });
});
