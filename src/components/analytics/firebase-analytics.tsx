"use client";

import { useEffect } from "react";
import { whenIdle } from "@/components/analytics/when-idle";

/** Starts Firebase Analytics once the page is loaded and the browser is idle. */
export function FirebaseAnalytics() {
  useEffect(
    () =>
      whenIdle(async () => {
        const { getFirebaseAnalytics } = await import("@/lib/firebase");
        await getFirebaseAnalytics();
      }),
    [],
  );
  return null;
}
