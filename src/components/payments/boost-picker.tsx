"use client";

import { useState } from "react";
import { Check, Clock, Gift, Loader2, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatLocale } from "@/lib/locale";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PriceDisplay } from "@/components/shared/price-display";
import { cn } from "@/lib/utils";
import { BOOST_PERKS, isBoostType, type BoostType } from "@/modules/payments/boosts";

export type BoostOffer = { type: string; priceAed: number; durationDays: number };
export type ActiveBoost = { type: string; endsAt: string };

const KNOWN_ERRORS = new Set([
  "BOOST_LIMIT",
  "LISTING_NOT_ACTIVE",
  "PAYMENTS_UNAVAILABLE",
  "PRICE_UNAVAILABLE",
  "NO_SLOT_LEFT",
  "FORBIDDEN",
]);

/**
 * The boost tiers side by side. Posting is free; this is the optional, paid
 * upgrade for one ad. Prices and durations come from the database.
 */
export function BoostPicker({
  listingId,
  offers,
  active,
  slotsLeft,
  available,
}: {
  listingId: string;
  offers: BoostOffer[];
  active: ActiveBoost[];
  slotsLeft: number;
  available: boolean;
}) {
  const t = useTranslations("promote");
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const date = new Intl.DateTimeFormat(formatLocale(locale), { dateStyle: "medium" });

  async function buy(type: string, useSlot: boolean) {
    setBusy(useSlot ? `${type}:slot` : type);
    try {
      const res = await fetch("/api/promotions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, type, useSlot }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = body?.error?.code;
        toast.error(KNOWN_ERRORS.has(code) ? t(`errors.${code}`) : t("errors.generic"));
        return;
      }
      if (body.appliedWithSlot) {
        toast.success(t("slotUsed"));
        router.push("/dashboard/listings");
        router.refresh();
        return;
      }
      router.push(body.checkoutPath);
    } catch {
      toast.error(t("errors.generic"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {!available && (
        <div
          role="status"
          className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm"
        >
          <p className="font-semibold">{t("unavailableTitle")}</p>
          <p className="mt-1 text-muted-foreground">{t("unavailableBody")}</p>
        </div>
      )}

      <ul className="grid gap-5 md:grid-cols-3">
        {offers.map((o) => {
          if (!isBoostType(o.type)) return null;
          const type: BoostType = o.type;
          const running = active.find((a) => a.type === type);
          const popular = type === "FEATURED";
          const canUseSlot = type === "FEATURED" && slotsLeft > 0;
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
              <h2 className="font-heading text-lg font-bold">{t(`types.${type}`)}</h2>
              <p className="mt-1 min-h-10 text-sm text-muted-foreground">
                {t(`tagline.${type}`)}
              </p>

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

              <ul className="mt-4 flex-1 space-y-2 text-sm">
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

              {running && (
                <p className="mt-4 flex items-start gap-2 rounded-lg bg-success/10 p-2.5 text-xs text-success">
                  <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>
                    {t("activeUntil", { date: date.format(new Date(running.endsAt)) })}{" "}
                    {t("extendHint", { days: o.durationDays })}
                  </span>
                </p>
              )}

              <div className="mt-5 space-y-2">
                {canUseSlot && (
                  <Button
                    className="w-full"
                    variant="accent"
                    disabled={!!busy}
                    onClick={() => void buy(type, true)}
                  >
                    {busy === `${type}:slot` ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Gift className="size-4" aria-hidden />
                    )}
                    {t("useSlot", { count: slotsLeft })}
                  </Button>
                )}
                <Button
                  className="w-full"
                  variant={canUseSlot ? "outline" : popular ? "accent" : "default"}
                  disabled={!!busy || !available}
                  onClick={() => void buy(type, false)}
                >
                  {busy === type && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {running ? t("extendFor") : t("boostFor")}
                  <PriceDisplay amount={o.priceAed} currency="AED" className="text-inherit" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex items-start gap-2.5 rounded-xl border bg-surface p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        <div className="space-y-1">
          <p>{t("freeNote")}</p>
          <p>{t("secureNote")}</p>
          <p>{t("limitNote")}</p>
        </div>
      </div>
    </div>
  );
}
