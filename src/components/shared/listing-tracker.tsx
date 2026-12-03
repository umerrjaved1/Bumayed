"use client";

import { useEffect } from "react";

type TrackEvent = "view" | "call" | "whatsapp" | "share";

function send(listingId: string, event: TrackEvent) {
  const body = JSON.stringify({ listingId, event });
  try {
    if (
      navigator.sendBeacon?.(
        "/api/listings/track",
        new Blob([body], { type: "application/json" }),
      )
    )
      return;
  } catch {
    /* fall back to fetch */
  }
  void fetch("/api/listings/track", {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => {});
}

/** Counts each kind of event at most once per browser session per ad. */
function once(listingId: string, event: TrackEvent): boolean {
  const key = `bm-track:${listingId}:${event}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    /* private mode: still count */
  }
  return true;
}

/**
 * Invisible helper on the ad page. Counts a view on load, and a Call,
 * WhatsApp or Share tap on any element marked data-track="call|whatsapp|share".
 */
export function ListingTracker({ listingId }: { listingId: string }) {
  useEffect(() => {
    if (once(listingId, "view")) send(listingId, "view");

    function onClick(e: MouseEvent) {
      const el = (e.target as Element | null)?.closest?.("[data-track]");
      const event = el?.getAttribute("data-track") as TrackEvent | null;
      if (event === "call" || event === "whatsapp" || event === "share") {
        if (once(listingId, event)) send(listingId, event);
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [listingId]);

  return null;
}
