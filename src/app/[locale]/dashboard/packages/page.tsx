import { PageHeader } from "@/components/shared/page-header";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { PackagesClient } from "@/components/payments/packages-client";
import { listActivePackages } from "@/modules/payments/service";

export const dynamic = "force-dynamic";

export default async function PackagesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/packages`)}`,
    );
  if (session.user.role !== "DEALER" && session.user.role !== "SUPER_ADMIN") {
    redirect(`/${locale}/dashboard`);
  }
  const t = await getTranslations("packages");
  const tdash = await getTranslations("dashboard");
  const packages = await listActivePackages();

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
        <div className="mt-0">
          <PackagesClient
            packages={packages.map((p) => ({
              id: p.id,
              name: p.name,
              nameAr: p.nameAr,
              priceAed: p.priceAed,
              validityDays: p.validityDays,
              featuredSlots: p.featuredSlots,
              monthlyListingQuota: p.monthlyListingQuota,
            }))}
          />
        </div>
      </div>
    </div>
  );
}
