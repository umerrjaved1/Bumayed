import { Receipt } from "lucide-react";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PriceDisplay } from "@/components/shared/price-display";
import { Link } from "@/i18n/navigation";
import { formatLocale, isArabic } from "@/lib/locale";
import { listMyPayments } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

const STATUS_VARIANT = {
  SUCCEEDED: "success",
  PENDING: "warning",
  INITIATED: "warning",
  FAILED: "destructive",
  CANCELLED: "secondary",
  REFUNDED: "secondary",
} as const;

export default async function PaymentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/payments`)}`,
    );

  const t = await getTranslations("payments");
  const tp = await getTranslations("promote");
  const tc = await getTranslations("checkout");
  const tdash = await getTranslations("dashboard");
  const items = await listMyPayments({ id: session.user.id, role: session.user.role });
  const date = new Intl.DateTimeFormat(formatLocale(locale), { dateStyle: "medium" });

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        breadcrumb={[
          { label: tdash("title"), href: "/dashboard" },
          { label: t("title") },
        ]}
      />
      <div className="container-page max-w-3xl py-8 sm:py-10">
        {items.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={t("emptyTitle")}
            body={t("emptyBody")}
            actionLabel={t("emptyAction")}
            actionHref="/dashboard/listings"
          />
        ) : (
          <ul className="space-y-3">
            {items.map((p) => {
              const s = p.summary;
              const title =
                s.kind === "PROMOTION"
                  ? tp("boostLine", {
                      type: s.boostType ? tp(`types.${s.boostType}`) : "",
                      days: s.durationDays ?? 0,
                    })
                  : tc("packageLine", {
                      name: (isArabic(locale) && s.packageNameAr) || s.packageName || "",
                    });
              const open = p.status === "INITIATED" || p.status === "PENDING";
              return (
                <li
                  key={p.id}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{title}</p>
                    {s.listingTitle && (
                      <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                        {s.listingTitle}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {date.format(p.paidAt ?? p.createdAt)} ·{" "}
                      <span className="font-mono uppercase">{p.id.slice(0, 8)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <PriceDisplay amount={p.amountAed} currency="AED" className="text-base" />
                    <Badge variant={STATUS_VARIANT[p.status]}>{t(`status.${p.status}`)}</Badge>
                    {open && (
                      <Button size="xs" variant="outline" render={<Link href={`/checkout/${p.id}`} />}>
                        {t("resume")}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
