import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Home,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/shared/search-bar";

/**
 * 404 that never strands the visitor: search right here, jump to a
 * category, or go home.
 */
export default function NotFound() {
  const t = useTranslations("errors");
  const tn = useTranslations("nav");

  const categories = [
    { href: "/cars", label: tn("cars"), icon: CATEGORY_ICONS.cars },
    { href: "/motorcycles", label: tn("motorcycles"), icon: CATEGORY_ICONS.motorcycles },
    { href: "/boats", label: tn("boats"), icon: CATEGORY_ICONS.boats },
    { href: "/plates", label: tn("plates"), icon: CATEGORY_ICONS.plates },
    { href: "/property", label: tn("property"), icon: CATEGORY_ICONS.property },
    {
      href: "/mobile-numbers",
      label: tn("mobile-numbers"),
      icon: CATEGORY_ICONS["mobile-numbers"],
    },
  ];

  return (
    <div className="bg-ink text-ink-foreground">
      <div className="mx-auto max-w-3xl px-4 pt-12 pb-16 text-center sm:pt-16">
        <p className="font-heading text-6xl font-extrabold text-accent sm:text-7xl">
          404
        </p>
        <h1 className="mt-3 font-heading text-2xl font-bold sm:text-3xl">
          {t("notFoundTitle")}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-white/75">
          {t("notFoundHint")}
        </p>

        <div className="mt-8 text-start">
          <SearchBar />
        </div>

        <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          {categories.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex h-full flex-col items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2 py-4 text-sm font-semibold transition-colors hover:bg-white/10"
              >
                <Icon className="size-6 text-accent" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <Button
          variant="ghost"
          size="lg"
          className="mt-6 text-white hover:bg-white/10 hover:text-white"
          render={<Link href="/" />}
        >
          <Home className="size-4" aria-hidden />
          {t("backHome")}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
