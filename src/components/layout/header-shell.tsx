"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Sticky header. On the homepage it sits transparent over the photo until
 * the page scrolls, then turns to compact glass. A thin gold line shows
 * reading position.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 8);
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, y / max) : 0);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const overlay = onHome && !scrolled;

  return (
    <header
      data-overlay={overlay || undefined}
      data-scrolled={scrolled || undefined}
      className={cn(
        "group/header sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow,color] duration-500",
        overlay
          ? "border-transparent bg-transparent text-white"
          : scrolled
            ? "glass border-border/60 text-foreground shadow-[0_8px_30px_-12px_oklch(0.2_0.04_258/0.18)]"
            : "border-transparent bg-background text-foreground",
      )}
    >
      {children}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-[-1px] h-[2px] origin-left bg-gradient-to-r from-accent via-gold-soft to-accent transition-opacity duration-300 rtl:origin-right"
        style={{ transform: `scaleX(${progress})`, opacity: scrolled ? 1 : 0 }}
      />
    </header>
  );
}
