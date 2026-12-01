import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { getCommercial } from "@/modules/admin/service";
import { Badge } from "@/components/ui/badge";
import { BoostPriceEditor } from "@/components/admin/boost-price-editor";
import { PriceDisplay } from "@/components/shared/price-display";
import { activeProvider } from "@/modules/payments/service";
import { formatLocale } from "@/lib/locale";
import { BOOST_RANK, type BoostType } from "@/modules/payments/boosts";

export const dynamic = "force-dynamic";

const STATUS_VARIANT = {
  SUCCEEDED: "success",
  PENDING: "warning",
  INITIATED: "warning",
  FAILED: "destructive",
  CANCELLED: "secondary",
  REFUNDED: "secondary",
} as const;

export default async function AdminCommercialPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await requireAdminPage(locale, "admin.commercial.manage");
  const t = await getTranslations("admin");
  const tp = await getTranslations("promote");
  const { packages, promotionPrices, payments } = await getCommercial({
    id: session.user.id,
    role: session.user.role,
  });
  const boosts = [...promotionPrices].sort(
    (a, b) => BOOST_RANK[a.type as BoostType] - BOOST_RANK[b.type as BoostType],
  );
  const date = new Intl.DateTimeFormat(formatLocale(locale), { dateStyle: "medium" });
  const provider = activeProvider();

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-lg font-semibold">{t("revenueHeading")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{t("revenueTotal")}</p>
            <PriceDisplay
              amount={payments.revenueAed}
              currency="AED"
              className="font-heading text-2xl font-bold"
            />
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{t("paidCount")}</p>
            <p className="font-heading text-2xl font-bold tabular-nums">
              {payments.paidCount}
            </p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{t("providerLabel")}</p>
            <p className="font-heading text-2xl font-bold capitalize">{provider}</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">{t("promotionPrices")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("promotionPricesHint")}</p>
        <ul className="mt-3 divide-y rounded-lg border">
          {boosts.map((p) => (
            <BoostPriceEditor
              key={p.id}
              row={{
                type: p.type,
                priceAed: p.priceAed,
                durationDays: p.durationDays,
                isActive: p.isActive,
              }}
            />
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold">{t("recentPayments")}</h2>
        {payments.recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("noPayments")}</p>
        ) : (
          <ul className="mt-3 divide-y rounded-lg border">
            {payments.recent.map((p) => {
              const m = (p.metadata ?? {}) as Record<string, unknown>;
              const what =
                p.purpose === "PROMOTION" && typeof m.promotionType === "string"
                  ? tp(`types.${m.promotionType}`)
                  : t("dealerPackage");
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{what}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.user.email} · {date.format(p.createdAt)} ·{" "}
                      <span className="font-mono uppercase">{p.id.slice(0, 8)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PriceDisplay amount={p.amountAed} currency="AED" />
                    <Badge variant={STATUS_VARIANT[p.status]}>{p.status}</Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">{t("packages")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("packagesHint")}</p>
        <ul className="mt-3 divide-y rounded-lg border">
          {packages.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-muted-foreground">
                  {p.validityDays} days · featured slots {p.featuredSlots}
                  {p.monthlyListingQuota == null
                    ? " · unlimited listings"
                    : ` · quota ${p.monthlyListingQuota}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PriceDisplay amount={p.priceAed} currency="AED" />
                <Badge variant={p.isActive ? "default" : "secondary"}>
                  {p.isActive ? t("active") : t("inactive")}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
