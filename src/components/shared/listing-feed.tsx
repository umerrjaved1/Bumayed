"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Loader2 } from "lucide-react";
import { ListingCard } from "@/components/shared/listing-card";
import { listingItemProps } from "@/components/shared/listing-item";
import { ListingViewGrid } from "@/components/shared/listing-view";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE, type ListingPublicDto } from "@/modules/listings/types";
import { cn } from "@/lib/utils";

type Loaded = { items: ListingPublicDto[]; page: number; totalPages: number };

/**
 * Ads already scrolled to, per search, so that coming back from an ad returns
 * to the same place instead of the first batch. Kept in memory for this visit.
 */
const remembered = new Map<string, Loaded & { at: number }>();
const REMEMBER_MS = 10 * 60 * 1000;

function recall(key: string) {
  const entry = remembered.get(key);
  return entry && Date.now() - entry.at < REMEMBER_MS ? entry : undefined;
}

/** The ad grid: the server renders the first batch, scrolling adds the rest. */
export function ListingFeed({
  children,
  query,
  firstIds,
  page,
  totalPages,
  nextHref,
  labels,
}: {
  /** The server-rendered first batch. */
  children: ReactNode;
  /** Query string for /api/listings, without the page. */
  query: string;
  firstIds: string[];
  page: number;
  totalPages: number;
  /** A real link to the next page, for crawlers and visitors without scripts. */
  nextHref: string;
  labels: {
    loadMore: string;
    loading: string;
    failed: string;
    retry: string;
    end: string;
  };
}) {
  const key = `${query}&page=${page}`;
  const [loaded, setLoaded] = useState<Loaded>(
    () => recall(key) ?? { items: [], page, totalPages },
  );
  // Restored after "back": those were seen before, so they do not animate.
  const [restored] = useState(loaded.items.length);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = loaded.page < loaded.totalPages;

  const loadMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus("loading");
    try {
      const response = await fetch(
        `/api/listings?${query}&page=${loaded.page + 1}`,
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as {
        items: ListingPublicDto[];
        page: number;
        totalPages: number;
      };
      // An ad posted meanwhile shifts the pages, so skip any already shown.
      const seen = new Set([...firstIds, ...loaded.items.map((l) => l.id)]);
      const next = {
        items: [...loaded.items, ...data.items.filter((l) => !seen.has(l.id))],
        page: data.page,
        totalPages: data.totalPages,
      };
      remembered.set(key, { ...next, at: Date.now() });
      setLoaded(next);
      setStatus("idle");
    } catch (error) {
      console.warn("Could not load more ads.", error);
      setStatus("failed");
    } finally {
      busy.current = false;
    }
  }, [query, key, firstIds, loaded]);

  // Start loading a little before the end of the list comes into view.
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || status !== "idle") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void loadMore();
      },
      { rootMargin: "0px 0px 600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, status, loadMore]);

  return (
    <>
      <ListingViewGrid>
        {children}
        {loaded.items.map((listing, i) => (
          <li key={listing.slug} {...listingItemProps(listing.id)}>
            <div
              className={cn(
                "h-full",
                i >= restored &&
                  "animate-in duration-700 ease-out-expo fill-mode-backwards fade-in slide-in-from-bottom-6",
              )}
              // Each new batch arrives as a short cascade.
              style={{ animationDelay: `${(i % PAGE_SIZE) * 60}ms` }}
            >
              <ListingCard listing={listing} />
            </div>
          </li>
        ))}
      </ListingViewGrid>

      <div
        ref={sentinel}
        // Keeps the site footer away while there is more to load (globals.css).
        data-feed-more={hasMore || undefined}
        data-feed-end=""
        className="mt-8 flex min-h-11 flex-col items-center justify-center gap-2 text-sm text-muted-foreground"
        aria-live="polite"
      >
        {status === "loading" ? (
          <p className="inline-flex items-center gap-2">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            {labels.loading}
          </p>
        ) : status === "failed" ? (
          <>
            <p>{labels.failed}</p>
            <Button variant="outline" onClick={() => void loadMore()}>
              {labels.retry}
            </Button>
          </>
        ) : hasMore ? (
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <a
                href={nextHref}
                onClick={(event) => {
                  event.preventDefault();
                  void loadMore();
                }}
              />
            }
          >
            {labels.loadMore}
          </Button>
        ) : loaded.totalPages > 1 ? (
          <p>{labels.end}</p>
        ) : null}
      </div>
    </>
  );
}
