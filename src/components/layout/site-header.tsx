import { getTranslations } from "next-intl/server";
import { Plus, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import type { VehicleCategoryCode } from "@/modules/listings/types";
import { getSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { CountrySwitcher } from "@/components/layout/country-switcher";
import { selectedCountry } from "@/lib/country";
import { getActiveCountryCodes } from "@/modules/locations/service";
import { HeaderShell } from "@/components/layout/header-shell";
import { NavLink } from "@/components/layout/nav-link";
import { BrandMark } from "@/components/layout/brand-mark";
import { AccountMenu } from "@/components/layout/account-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { countUnread } from "@/modules/notifications/service";
import {
  MobileNav,
  type MobileNavAccount,
} from "@/components/layout/mobile-nav";

export async function SiteHeader() {
  const t = await getTranslations("common");
  const tn = await getTranslations("nav");
  const td = await getTranslations("dashboard");
  const tauth = await getTranslations("auth");
  let session: Awaited<ReturnType<typeof getSession>> = null;
  let countries: Awaited<ReturnType<typeof getActiveCountryCodes>> = [];
  let selected: Awaited<ReturnType<typeof selectedCountry>> = "AE";
  try {
    [session, countries, selected] = await Promise.all([
      getSession(),
      getActiveCountryCodes(),
      selectedCountry(),
    ]);
  } catch (error) {
    console.warn("Header is showing without location data.", error);
  }

  // Unread notices for the bell; a failed count just hides the badge.
  let unread = 0;
  if (session?.user?.id) {
    try {
      unread = await countUnread(session.user.id);
    } catch (error) {
      console.warn("Header is showing without the unread count.", error);
    }
  }

  const role = session?.user?.role;
  const accountHref =
    role === "SUPER_ADMIN" || role === "MODERATOR"
      ? "/admin"
      : role === "DEALER"
        ? "/dashboard/dealer"
        : "/dashboard";

  const mobileAccount: MobileNavAccount = session?.user
    ? {
        signedIn: true,
        name: session.user.name ?? td("account"),
        href: accountHref,
        labels: {
          account: td("account"),
          myListings: td("listings"),
          signOut: td("signOut"),
        },
      }
    : {
        signedIn: false,
        labels: {
          account: td("account"),
          login: t("login"),
          register: tauth("createAccount"),
        },
      };

  const links = [
    { href: "/cars", label: tn("cars") },
    { href: "/motorcycles", label: tn("motorcycles") },
    { href: "/boats", label: tn("boats") },
    // Number plates are issued per UAE emirate: no tab when browsing another country.
    ...(selected === undefined || selected === "AE"
      ? [{ href: "/plates", label: tn("plates") }]
      : []),
    { href: "/property", label: tn("property") },
  ] as const;

  return (
    <HeaderShell>
      <div className="container-page flex h-16 items-center gap-2 sm:gap-3">
        <MobileNav
          links={links}
          brandLabel={t("brand")}
          account={mobileAccount}
          countries={countries}
          selectedCountry={selected}
        />

        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-lg"
        >
          <BrandMark />
          <span className="flex flex-col leading-none">
            <span className="font-heading text-lg font-extrabold tracking-tight text-primary">
              {t("brand")}
            </span>{" "}
            <span className="mt-0.5 hidden text-[0.65rem] font-medium tracking-wide text-muted-foreground uppercase sm:block">
              {t("tagline")}
            </span>
          </span>
        </Link>

        <nav
          aria-label="Main"
          className="ms-4 hidden items-center lg:flex xl:ms-8"
        >
          {links.map((link) => {
            const Icon =
              CATEGORY_ICONS[link.href.slice(1) as VehicleCategoryCode];
            return (
              <NavLink key={link.href} href={link.href}>
                <Icon className="hidden size-4 xl:block" aria-hidden />
                {link.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="ms-auto flex items-center gap-1 sm:gap-1.5">
          {/* Only appears once more than one country is switched on */}
          <div className="hidden lg:block">
            <CountrySwitcher countries={countries} selected={selected} />
          </div>
          <LanguageSwitcher />
          {session?.user && (
            <NotificationBell
              count={unread}
              label={td("notificationsUnread", { count: unread })}
            />
          )}
          {session?.user ? (
            <AccountMenu
              name={session.user.name ?? td("account")}
              email={session.user.email}
              homeHref={accountHref}
              labels={{
                account: td("account"),
                home:
                  role === "SUPER_ADMIN" || role === "MODERATOR"
                    ? td("adminNav")
                    : role === "DEALER"
                      ? td("dealerNav")
                      : td("title"),
                myListings: td("listings"),
                favorites: td("favoritesNav"),
                notifications: td("notificationsNav"),
                profile: td("profileNav"),
                signOut: td("signOut"),
              }}
            />
          ) : (
            <Button
              variant="ghost"
              className="hidden sm:inline-flex"
              render={<Link href="/auth/login" />}
            >
              <UserRound className="size-4 text-muted-foreground" aria-hidden />
              {t("login")}
            </Button>
          )}
          <Button
            variant="accent"
            className="ms-1 hidden md:inline-flex"
            render={
              <Link
                href={
                  session?.user ? "/dashboard/listings/new" : "/auth/register"
                }
              />
            }
          >
            <Plus className="size-4" strokeWidth={2.5} aria-hidden />
            {t("postAd")}
          </Button>
        </div>
      </div>
    </HeaderShell>
  );
}
