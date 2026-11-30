import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { PriceDisplay } from "@/components/shared/price-display";
import { cn } from "@/lib/utils";
import { BOOST_PERKS, isBoostType, type BoostType } from "@/modules/payments/boosts";

export type PublicBoostOffer = { type: string; priceAed: number; durationDays: number };

/**
 * Read-only boost tiers for public pages (home, pricing). Prices and days come
 * from the database, so an admin edit shows up here without a deploy. Buying
 * happens from an ad's own boost page.
 */
export function BoostTiers({
  offers,
  showPerks = false,
}: {
  offers: PublicBoostOffer[];
  showPerks?: boolean;
}) {
  const t = useTranslations("promote");
  return (
    <ul className="grid gap-5 md:grid-cols-3">
      {offers.map((o) => {
        if (!isBoostType(o.type)) return null;
        const type: BoostType = o.type;
        const popular = type === "FEATURED";
        return (
          <li
            key={type}
            className={cn(
              "relative flex flex-col rounded-2xl border bg-card p-5 shadow-card",
              popular && "border-accent ring-2 ring-accent/40",
            )}
          >
            {popular && (
              <Badge variant="featured" className="absolute -top-2.5 start-5 h-5">
                {t("popular")}
              </Badge>
            )}
            <h3 className="font-heading text-lg font-bold">{t(`types.${type}`)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t(`tagline.${type}`)}</p>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
              <PriceDisplay
                amount={o.priceAed}
                currency="AED"
                className="font-heading text-3xl font-extrabold"
              />
              <span className="text-sm text-muted-foreground">
                {t("forDays", { days: o.durationDays })}
              </span>
            </p>
            {showPerks && (
              <ul className="mt-4 space-y-2 text-sm">
                {BOOST_PERKS[type].map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-hidden
                      strokeWidth={2.5}
                    />
                    <span>
                      {perk === "badge" ? t(`perks.badge.${type}`) : t(`perks.${perk}`)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
