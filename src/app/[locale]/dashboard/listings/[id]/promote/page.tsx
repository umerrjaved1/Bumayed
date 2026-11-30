import { PageHeader } from "@/components/shared/page-header";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { PromoteClient } from "@/components/payments/promote-client";
import { prisma } from "@/lib/prisma";
import { listPromotionOffers } from "@/modules/payments/service";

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

  const listing = await prisma.listing.findUnique({ where: { id } });
  if (!listing || listing.sellerId !== session.user.id) notFound();

  const t = await getTranslations("promote");
  const tdash = await getTranslations("dashboard");
  const offers = await listPromotionOffers();

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={`${listing.title}. ${t("subtitle")}`}
        breadcrumb={[
          { label: tdash("title"), href: "/dashboard" },
          { label: tdash("listings"), href: "/dashboard/listings" },
          { label: t("title") },
        ]}
      />
      <div className="container-page max-w-3xl py-8 sm:py-10">
        <PromoteClient
          listingId={listing.id}
          offers={offers.map((o) => ({
            type: o.type,
            priceAed: o.priceAed,
            durationDays: o.durationDays,
          }))}
        />
      </div>
    </div>
  );
}
