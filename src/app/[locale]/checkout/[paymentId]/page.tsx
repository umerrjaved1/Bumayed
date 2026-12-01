import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { CheckoutPanel } from "@/components/payments/checkout-panel";
import { PageHeader } from "@/components/shared/page-header";
import { PriceDisplay } from "@/components/shared/price-display";
import { isArabic } from "@/lib/locale";
import {
  activeProvider,
  getMyPayment,
  sandboxPaymentsAllowed,
} from "@/modules/payments/service";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; paymentId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, paymentId } = await params;
  const query = await searchParams;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/checkout/${paymentId}`)}`,
    );

  const payment = await getMyPayment(
    { id: session.user.id, role: session.user.role },
    paymentId,
  ).catch(() => null);
  if (!payment) notFound();

  const t = await getTranslations("checkout");
  const tp = await getTranslations("promote");
  const s = payment.summary;
  const isBoost = payment.summary.kind === "PROMOTION";
  const days = s.durationDays ?? 0;

  const item = isBoost
    ? tp("boostLine", {
        type: s.boostType ? tp(`types.${s.boostType}`) : "",
        days,
      })
    : t("packageLine", {
        name: (isArabic(locale) && s.packageNameAr) || s.packageName || "",
      });
  const retryHref = isBoost && s.listingId
    ? `/dashboard/listings/${s.listingId}/promote`
    : "/dashboard/packages";

  return (
    <div>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="container-page max-w-xl space-y-6 py-8 sm:py-10">
        <section aria-labelledby="order-heading" className="rounded-2xl border bg-card p-5 shadow-card">
          <h2 id="order-heading" className="text-sm font-semibold text-muted-foreground">
            {t("orderSummary")}
          </h2>
          <dl className="mt-3 divide-y text-sm">
            <div className="flex items-start justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">{t("item")}</dt>
              <dd className="text-end font-medium">{item}</dd>
            </div>
            {isBoost && s.listingTitle && (
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="text-muted-foreground">{t("forAd")}</dt>
                <dd className="line-clamp-2 text-end font-medium">{s.listingTitle}</dd>
              </div>
            )}
            <div className="flex items-start justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">{t("reference")}</dt>
              <dd className="font-mono text-xs uppercase">{payment.id.slice(0, 8)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 pt-3">
              <dt className="font-semibold">{t("total")}</dt>
              <dd>
                <PriceDisplay
                  amount={payment.amountAed}
                  currency="AED"
                  className="font-heading text-2xl font-extrabold"
                />
              </dd>
            </div>
          </dl>
        </section>

        <CheckoutPanel
          paymentId={payment.id}
          initialStatus={payment.status}
          amountAed={payment.amountAed}
          sandbox={activeProvider() === "sandbox" && sandboxPaymentsAllowed()}
          returning={query.return === "1"}
          cancelledOnProvider={query.cancelled === "1"}
          retryHref={retryHref}
        />
      </div>
    </div>
  );
}
