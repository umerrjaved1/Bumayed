"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Sticky header: always a solid white bar so navigation stays legible on
 * every page; it gains a hairline shadow once the page scrolls.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      data-site-header=""
      data-scrolled={scrolled || undefined}
      className={cn(
        "group/header sticky top-0 z-50 border-b bg-background text-foreground transition-shadow duration-200",
        scrolled && "shadow-card",
      )}
    >
      {children}
    </header>
  );
}
