import { describe, expect, it } from "vitest";
import { assertOwnsListing, canManageListing } from "./policies";

const seller = { id: "s1", role: "INDIVIDUAL" as const };
const other = { id: "o1", role: "DEALER" as const };
const moderator = { id: "m1", role: "MODERATOR" as const };
const admin = { id: "a1", role: "SUPER_ADMIN" as const };

describe("listing policies", () => {
  it("lets moderators view/manage any listing for moderation", () => {
    expect(canManageListing(moderator, "s1")).toBe(true);
    expect(canManageListing(admin, "s1")).toBe(true);
    expect(canManageListing(other, "s1")).toBe(false);
  });

  it("only lets the owner edit a listing's content", () => {
    expect(() => assertOwnsListing(seller, "s1")).not.toThrow();
    expect(() => assertOwnsListing(other, "s1")).toThrow("FORBIDDEN");
    expect(() => assertOwnsListing(moderator, "s1")).toThrow("FORBIDDEN");
    expect(() => assertOwnsListing(admin, "s1")).toThrow("FORBIDDEN");
    expect(() => assertOwnsListing(null, "s1")).toThrow("UNAUTHORIZED");
  });
});
