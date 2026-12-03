import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BoostTiers } from "@/components/payments/boost-tiers";
import { PageHeader } from "@/components/shared/page-header";
import { PriceDisplay } from "@/components/shared/price-display";
import { SectionHeading } from "@/components/shared/section-heading";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isArabic } from "@/lib/locale";
import { getSession } from "@/lib/session";
import { publicMetadata } from "@/lib/seo";
import {
  listActivePackages,
  listPromotionOffers,
  paymentsAvailable,
} from "@/modules/payments/service";

export const dynamic = "force-dynamic";

const QA = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return publicMetadata({
    locale,
    path: "/pricing",
    title: t("title"),
    description: t("subtitle"),
  });
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const tp = await getTranslations("packages");

  // Prices are nice to show but must never take the page down.
  const [offers, packages, session] = await Promise.all([
    listPromotionOffers().catch(() => []),
    listActivePackages().catch(() => []),
    getSession().catch(() => null),
  ]);
  const role = session?.user?.role;
  const dealerHref =
    role === "DEALER" || role === "SUPER_ADMIN"
      ? "/dashboard/packages"
      : session?.user
        ? "/dashboard"
        : "/auth/register?type=dealer";
  const available = paymentsAvailable();

  return (
    <div>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="container-page space-y-12 py-8 sm:py-12">
        <div className="rounded-xl border border-success/30 bg-success/10 p-5">
          <p className="font-heading text-lg font-bold">{t("freeTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("freeBody")}</p>
          <Button
            className="mt-4"
            variant="accent"
            render={<Link href="/dashboard/listings/new" />}
          >
            {t("postFree")}
          </Button>
        </div>

        {!available && (
          <p
            role="status"
            className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm"
          >
            {t("soon")}
          </p>
        )}

        <section aria-labelledby="boost-heading">
          <SectionHeading
            as="h2"
            title={<span id="boost-heading">{t("boostTitle")}</span>}
            subtitle={t("boostSubtitle")}
          />
          <div className="mt-8">
            {offers.length > 0 ? (
              <BoostTiers offers={offers} showPerks />
            ) : (
              <p className="text-sm text-muted-foreground">{t("noOffers")}</p>
            )}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{t("boostHow")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t("vatNote")}</p>
          <Button
            className="mt-4"
            variant="outline"
            render={<Link href="/dashboard/listings" />}
          >
            {t("boostCta")}
          </Button>
        </section>

        {packages.length > 0 && (
          <section aria-labelledby="packages-heading">
            <SectionHeading
              as="h2"
              title={<span id="packages-heading">{t("packagesTitle")}</span>}
              subtitle={t("packagesSubtitle")}
            />
            <ul className="mt-6 grid gap-5 md:grid-cols-3">
              {packages.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-col rounded-2xl border bg-card p-5 shadow-card"
                >
                  <h3 className="font-heading text-lg font-bold">
                    {isArabic(locale) && p.nameAr ? p.nameAr : p.name}
                  </h3>
                  <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
                    <PriceDisplay
                      amount={p.priceAed}
                      currency="AED"
                      className="font-heading text-3xl font-extrabold"
                    />
                    <span className="text-sm text-muted-foreground">
                      / {p.validityDays} {tp("days")}
                    </span>
                  </p>
                  <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                    <li>{tp("slots", { count: p.featuredSlots })}</li>
                    <li>
                      {p.monthlyListingQuota == null
                        ? tp("unlimited")
                        : tp("quota", { count: p.monthlyListingQuota })}
                    </li>
                  </ul>
                </li>
              ))}
            </ul>
            <p className="mt-5 max-w-3xl text-sm text-muted-foreground">
              {t("packagesTerms")}{" "}
              <a
                href="https://wa.me/971507587550"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline underline-offset-4"
              >
                {t("refundNote")}
              </a>
            </p>
            <Button className="mt-5" render={<Link href={dealerHref} />}>
              {t("packagesCta")}
            </Button>
          </section>
        )}

        <section aria-labelledby="faq-heading">
          <SectionHeading
            as="h2"
            title={<span id="faq-heading">{t("faqTitle")}</span>}
          />
          <Accordion className="mt-4">
            {QA.map((n) => (
              <AccordionItem key={n} value={n}>
                <AccordionTrigger>{t(`q${n}`)}</AccordionTrigger>
                <AccordionContent>{t(`a${n}`)}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </div>
    </div>
  );
}
