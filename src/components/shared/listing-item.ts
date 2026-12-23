import type { CSSProperties } from "react";

/** One list item, the same for server- and browser-rendered cards. */
export const listingItemProps = (id: string) => ({
  className: "h-full min-w-0",
  // Names the card while the grid size switches (see globals.css).
  style: { "--vt": `ad-${id}` } as CSSProperties,
});
