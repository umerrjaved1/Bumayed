"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

/** Roughly one screen of scrolling before the button is worth showing. */
const SHOW_AFTER = 600;

/** Floating "go to top", stacked above the WhatsApp button's corner. */
export function BackToTop() {
  const t = useTranslations("common");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function goToTop() {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "instant" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={goToTop}
      aria-label={t("backToTop")}
      title={t("backToTop")}
      className={cn(
        "fixed end-[1.375rem] bottom-[calc(8.75rem+env(safe-area-inset-bottom))] z-40 grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-1 ring-white/20 transition-all duration-300 hover:-translate-y-0.5 md:end-[1.875rem] md:bottom-[5.5rem]",
        // "invisible" also takes it out of the tab order.
        visible ? "opacity-100" : "invisible translate-y-3 opacity-0",
      )}
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
