import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const { sellerActionsFor } = await import("./seller-service");

describe("seller actions offered per status", () => {
  it("never offers Submit on a rejected ad (it must be edited first)", () => {
    expect(sellerActionsFor("REJECTED")).toEqual(["remove"]);
  });
  it("offers Submit on a draft", () => {
    expect(sellerActionsFor("DRAFT")).toEqual(["submit", "remove"]);
  });
  it("offers pause and sold on a live ad, not reactivate or renew", () => {
    expect(sellerActionsFor("ACTIVE")).toEqual(["pause", "sold", "remove"]);
  });
  it("offers reactivate when paused and renew when expired", () => {
    expect(sellerActionsFor("PAUSED")).toEqual(["reactivate", "remove"]);
    expect(sellerActionsFor("EXPIRED")).toEqual(["renew", "remove"]);
  });
  it("offers nothing on a removed ad", () => {
    expect(sellerActionsFor("REMOVED")).toEqual([]);
  });
});

describe("editing keeps spec fields the wizard does not show", () => {
  it("carries colour, body type and warranty, not wizard-managed keys", async () => {
    const { extraSpecsOf } = await import("./seller-service");
    expect(
      extraSpecsOf({
        colour: "Pearl White",
        bodyType: "SUV",
        warranty: false,
        transmission: "AUTOMATIC",
        condition: "USED",
        plateDigits: 3,
        nested: { no: true },
      }),
    ).toEqual({ colour: "Pearl White", bodyType: "SUV", warranty: false });
  });
});
