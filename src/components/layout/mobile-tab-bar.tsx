"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Compass, Heart, Home, Plus, UserRound } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type MobileTabBarProps = {
  signedIn: boolean;
  accountHref: string;
};

/** Pages that bring their own bottom bar or don't need the shopper tabs. */
const HIDDEN_PREFIXES = [
  "/listings/",
  "/admin",
  "/auth",
  "/checkout",
  "/dashboard/listings/new",
];

/**
 * App-style bottom navigation for phones. It tucks away while you scroll
 * down to read and slides back as soon as you scroll up.
 */
export function MobileTabBar({ signedIn, accountHref }: MobileTabBarProps) {
  const t = useTranslations("tabBar");
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY.current;
        if (Math.abs(delta) > 6) {
          // Always show near the top and at the very bottom of the page.
          const atBottom =
            window.innerHeight + y >=
            document.documentElement.scrollHeight - 24;
          setHidden(delta > 0 && y > 120 && !atBottom);
          lastY.current = y;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (
    HIDDEN_PREFIXES.some((p) => pathname.startsWith(p)) ||
    // The edit wizard, like the post wizard, needs the whole screen.
    /^\/dashboard\/listings\/[^/]+\/edit$/.test(pathname)
  )
    return null;

  const isBrowse = [
    "/cars",
    "/motorcycles",
    "/boats",
    "/plates",
    "/property",
    "/mobile-numbers",
  ].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  const favHref = signedIn
    ? "/dashboard/favorites"
    : `/auth/login?callbackUrl=${encodeURIComponent("/dashboard/favorites")}`;

  const tabs = [
    { href: "/", label: t("home"), icon: Home, active: pathname === "/" },
    { href: "/cars", label: t("browse"), icon: Compass, active: isBrowse },
    null, // centre action
    {
      href: favHref,
      label: t("saved"),
      icon: Heart,
      active: pathname.startsWith("/dashboard/favorites"),
    },
    {
      href: signedIn ? accountHref : "/auth/login",
      label: signedIn ? t("account") : t("login"),
      icon: UserRound,
      active:
        signedIn &&
        pathname.startsWith("/dashboard") &&
        !pathname.startsWith("/dashboard/favorites"),
    },
  ];

  return (
    <nav
      aria-label="Quick navigation"
      data-hidden={hidden || undefined}
      className="site-tab-bar fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] transition-transform duration-300 data-[hidden]:translate-y-full md:hidden"
    >
      <ul className="relative grid grid-cols-5 items-center px-1">
        {tabs.map((tab, i) =>
          tab === null ? (
            <li key="post" className="flex justify-center">
              <Link
                href={signedIn ? "/dashboard/listings/new" : "/auth/register"}
                className="flex h-14 flex-col items-center justify-center gap-0.5 text-[0.68rem] font-semibold text-foreground"
              >
                <span className="grid h-8 w-11 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <Plus className="size-5" strokeWidth={2.5} aria-hidden />
                </span>
                {t("post")}
              </Link>
            </li>
          ) : (
            <li key={i}>
              <Link
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "relative flex h-14 flex-col items-center justify-center gap-1 rounded-lg text-[0.68rem] font-medium transition-colors active:bg-muted",
                  tab.active
                    ? "font-semibold text-primary"
                    : "text-muted-foreground",
                )}
              >
                <tab.icon
                  className="size-[1.3rem]"
                  strokeWidth={tab.active ? 2.4 : 1.9}
                  aria-hidden
                />
                {tab.label}
                {tab.active && (
                  <span
                    aria-hidden
                    className="absolute -top-px h-0.5 w-8 rounded-full bg-accent"
                  />
                )}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
