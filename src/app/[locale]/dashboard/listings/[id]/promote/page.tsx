import { PageHeader } from "@/components/shared/page-header";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { BoostPicker } from "@/components/payments/boost-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { getBoostContext } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

export default async function PromotePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/listings/${id}/promote`)}`,
    );

  const ctx = await getBoostContext(
    { id: session.user.id, role: session.user.role },
    id,
  ).catch(() => null);
  if (!ctx) notFound();

  const t = await getTranslations("promote");
  const tdash = await getTranslations("dashboard");
  const { listing } = ctx;

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={t("subtitle", { title: listing.title })}
        breadcrumb={[
          { label: tdash("title"), href: "/dashboard" },
          { label: tdash("listings"), href: "/dashboard/listings" },
          { label: t("title") },
        ]}
      />
      <div className="container-page py-8 sm:py-10">
        {listing.status !== "ACTIVE" ? (
          <EmptyState
            title={t("notLiveTitle")}
            body={t("notLiveBody")}
            actionLabel={t("backToListings")}
            actionHref="/dashboard/listings"
          />
        ) : ctx.offers.length === 0 ? (
          <EmptyState
            title={t("noOffersTitle")}
            body={t("noOffersBody")}
            actionLabel={t("backToListings")}
            actionHref="/dashboard/listings"
          />
        ) : (
          <BoostPicker
            listingId={listing.id}
            offers={ctx.offers.map((o) => ({
              type: o.type,
              priceAed: o.priceAed,
              durationDays: o.durationDays,
            }))}
            active={ctx.active.map((a) => ({
              type: a.type,
              endsAt: a.endsAt.toISOString(),
            }))}
            slotsLeft={ctx.slotsLeft}
            available={ctx.available}
          />
        )}
      </div>
    </div>
  );
}
