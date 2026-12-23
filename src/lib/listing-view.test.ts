import { describe, expect, it } from "vitest";
import { nextListingView, parseListingView } from "./listing-view";

describe("listing view", () => {
  it("steps through all four views on wider screens", () => {
    expect(nextListingView("dense", false)).toBe("roomy");
    expect(nextListingView("roomy", false)).toBe("single");
    expect(nextListingView("single", false)).toBe("row");
    expect(nextListingView("row", false)).toBe("dense");
  });

  it("skips the two-column view on phones, where it equals one column", () => {
    expect(nextListingView("dense", true)).toBe("single");
    expect(nextListingView("roomy", true)).toBe("row");
    expect(nextListingView("row", true)).toBe("dense");
  });

  it("ignores an unknown saved value", () => {
    expect(parseListingView("huge")).toBeUndefined();
    expect(parseListingView("row")).toBe("row");
  });
});
