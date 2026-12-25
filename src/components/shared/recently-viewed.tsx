"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import {
  ListingCard,
  type ListingCardData,
} from "@/components/shared/listing-card";
import { Rail } from "@/components/motion/rail";
import { railItem } from "@/components/motion/rail-item";

/**
 * "Recently viewed" lives only in this browser (localStorage): nothing is
 * sent to the server. Storage can be unavailable (private mode, blocked
 * site data), so every access is guarded and the UI simply hides.
 */
const KEY = "bumayed:recently-viewed";
const MAX = 12;

function read(): ListingCardData[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as ListingCardData[]) : [];
  } catch {
    return [];
  }
}

function write(items: ListingCardData[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked: skip */
  }
}

/** Drop on the ad page: remembers this ad for the homepage row. */
export function RecentlyViewedTracker({ listing }: { listing: ListingCardData }) {
  useEffect(() => {
    const entry: ListingCardData = {
      ...listing,
      // Keep the stored copy small: the first photo is all a card shows.
      photos: listing.photos.slice(0, 1),
    };
    const rest = read().filter((l) => l.slug !== listing.slug);
    write([entry, ...rest].slice(0, MAX));
  }, [listing]);
  return null;
}

/** Homepage row: "Recently viewed", hidden until the visitor has opened an ad. */
export function RecentlyViewedRail({
  title,
  subtitle,
  clearLabel,
}: {
  title: string;
  subtitle: string;
  clearLabel: string;
}) {
  const [items, setItems] = useState<ListingCardData[]>([]);

  useEffect(() => {
    // Read after mount (storage is browser-only), off the critical path.
    const id = window.setTimeout(() => setItems(read().slice(0, 6)), 0);
    return () => window.clearTimeout(id);
  }, []);

  if (items.length === 0) return null;

  function clear() {
    write([]);
    setItems([]);
  }

  return (
    <section className="container-page pb-10 sm:pb-14">
      <SectionHeading size="page" title={title} subtitle={subtitle}>
        <Button variant="ghost" size="sm" onClick={clear} className="shrink-0 text-muted-foreground">
          <X className="size-4" aria-hidden />
          {clearLabel}
        </Button>
      </SectionHeading>
      <div className="mt-6">
        <Rail className="sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {items.map((l) => (
            <div key={l.slug} className={`${railItem} h-auto sm:h-full`}>
              <ListingCard listing={l} />
            </div>
          ))}
        </Rail>
      </div>
    </section>
  );
}
