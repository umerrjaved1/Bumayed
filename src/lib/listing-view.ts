/** Shared by the server (first render) and the toggle button (client). */
export const LISTING_VIEW_COOKIE = "bumayed_view";

/** In the order the button steps through them. */
export const LISTING_VIEWS = ["dense", "roomy", "single", "row"] as const;

export type ListingView = (typeof LISTING_VIEWS)[number];

export function parseListingView(value?: string): ListingView | undefined {
  return LISTING_VIEWS.find((view) => view === value);
}

/** The view after `current`. Phones skip "roomy": there it looks like "single". */
export function nextListingView(
  current: ListingView,
  phone: boolean,
): ListingView {
  const views = LISTING_VIEWS.filter((view) => !phone || view !== "roomy");
  const at = views.indexOf(phone && current === "roomy" ? "single" : current);
  return views[(at + 1) % views.length]!;
}
