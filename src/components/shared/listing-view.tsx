"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { Grid2x2, Grid3x3, LayoutList, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  LISTING_VIEW_COOKIE,
  nextListingView,
  type ListingView,
} from "@/lib/listing-view";
import { cn } from "@/lib/utils";

/**
 * How the ad list is laid out: "dense" is 3 across (2 on phones), "roomy" 2
 * across, "single" one large card, "row" the photo beside the details (see
 * listing-card.tsx). Until the visitor picks one, the screen size decides.
 */
const GRID_CLASSES = {
  auto: "gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3",
  dense: "grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4",
  roomy: "gap-4 sm:grid-cols-2 sm:gap-5",
  single: "grid-cols-1 gap-5",
  row: "grid-cols-1 gap-3 sm:gap-4",
};

const ViewContext = createContext<{
  view: ListingView | undefined;
  setView: (view: ListingView) => void;
} | null>(null);

const cards = () =>
  Array.from(document.querySelectorAll<HTMLElement>(".listing-grid > li"));

const onScreen = (card: HTMLElement) => {
  const box = card.getBoundingClientRect();
  return box.bottom > 0 && box.top < window.innerHeight;
};

/**
 * Only cards you can see are animated: naming every loaded one makes a long
 * list stutter.
 */
const markOnScreen = () =>
  cards()
    .filter(onScreen)
    .forEach((card) => (card.dataset.moving = ""));

/**
 * Card heights differ between views, so note where the top card on screen is
 * and scroll it back there afterwards. Does nothing near the top of the list.
 */
function holdPlace() {
  const header = 140; // the header and, on phones, the sticky toolbar
  const grid = document.querySelector(".listing-grid");
  if (!grid || grid.getBoundingClientRect().top >= header) return () => {};
  const anchor = cards().find((c) => c.getBoundingClientRect().bottom > header);
  if (!anchor) return () => {};
  const top = anchor.getBoundingClientRect().top;
  return () =>
    window.scrollBy({
      top: anchor.getBoundingClientRect().top - Math.max(top, header / 2),
      behavior: "instant",
    });
}

/** Also for cards shown outside the list, where there is no view. */
export const useOptionalListingView = () => useContext(ViewContext);

function useListingView() {
  const context = useOptionalListingView();
  if (!context) throw new Error("Missing ListingViewProvider");
  return context;
}

export function ListingViewProvider({
  initialView,
  children,
}: {
  initialView: ListingView | undefined;
  children: ReactNode;
}) {
  const [view, setView] = useState(initialView);
  return <ViewContext value={{ view, setView }}>{children}</ViewContext>;
}

export function ListingViewGrid({ children }: { children: ReactNode }) {
  const { view } = useListingView();
  return (
    <ul
      data-view={view ?? "auto"}
      className={cn(
        "listing-grid mt-3 grid sm:mt-5",
        GRID_CLASSES[view ?? "auto"],
      )}
    >
      {children}
    </ul>
  );
}

/**
 * Floating button that steps through the views; the cards glide into place.
 * It sits above the back-to-top and WhatsApp buttons in the same corner.
 */
export function ListingViewToggle({ label }: { label: string }) {
  const { view, setView } = useListingView();
  const running = useRef(0);

  function toggle() {
    const wider = (query: string) => window.matchMedia(query).matches;
    const phone = !wider("(min-width: 40rem)");
    const current =
      view ??
      (wider("(min-width: 80rem)") ? "dense" : phone ? "single" : "roomy");
    const next = nextListingView(current, phone);
    // Remembered for a year, and read on the server so the page never jumps.
    document.cookie = `${LISTING_VIEW_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;

    const restorePlace = holdPlace();
    const apply = () => {
      flushSync(() => setView(next));
      restorePlace();
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || !document.startViewTransition) {
      apply();
      return;
    }
    // Cards are only named while switching (see globals.css).
    const root = document.documentElement;
    root.classList.add("listing-view-switching");
    running.current += 1;
    markOnScreen();
    document
      .startViewTransition(() => {
        apply();
        markOnScreen(); // and those that have just come into view
      })
      .finished.finally(() => {
        running.current -= 1;
        if (running.current === 0) {
          root.classList.remove("listing-view-switching");
          cards().forEach((card) => delete card.dataset.moving);
        }
      });
  }

  // The icon shows the view you get by pressing the button. It depends on the
  // screen: see nextListingView and the automatic first view above.
  const animation = "size-4 animate-in duration-300 zoom-in-50 spin-in-90";
  const icons = {
    dense: (
      <>
        <Square className={cn(animation, "sm:hidden")} aria-hidden />
        <Grid2x2 className={cn(animation, "hidden sm:block")} aria-hidden />
      </>
    ),
    roomy: (
      <>
        <LayoutList className={cn(animation, "sm:hidden")} aria-hidden />
        <Square className={cn(animation, "hidden sm:block")} aria-hidden />
      </>
    ),
    single: <LayoutList className={animation} aria-hidden />,
    row: (
      <>
        <Grid2x2 className={cn(animation, "sm:hidden")} aria-hidden />
        <Grid3x3 className={cn(animation, "hidden sm:block")} aria-hidden />
      </>
    ),
    auto: (
      <>
        <LayoutList className="size-4 sm:hidden" aria-hidden />
        <Square className="hidden size-4 sm:block xl:hidden" aria-hidden />
        <Grid2x2 className="hidden size-4 xl:block" aria-hidden />
      </>
    ),
  };

  return (
    <Button
      variant="accent"
      size="icon"
      className="listing-view-fab fixed end-[1.375rem] bottom-[calc(12.25rem+env(safe-area-inset-bottom))] z-40 size-11 rounded-full shadow-lg md:end-[1.875rem] md:bottom-[9rem]"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      {/* Keyed so the icon animates each time the view changes */}
      <span key={view ?? "auto"} className="contents">
        {icons[view ?? "auto"]}
      </span>
    </Button>
  );
}
