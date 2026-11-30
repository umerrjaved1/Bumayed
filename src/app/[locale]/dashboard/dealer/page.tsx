import { PageHeader } from "@/components/shared/page-header";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { DealerDashboardClient } from "@/components/dealer/dealer-dashboard";
import { getDealerDashboard } from "@/modules/dealer/service";

export const dynamic = "force-dynamic";

export default async function DealerDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user) {
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/dealer`)}`,
    );
  }
  if (session.user.role !== "DEALER" && session.user.role !== "SUPER_ADMIN") {
    redirect(`/${locale}/dashboard`);
  }

  const t = await getTranslations("dealerDashboard");
  const tdash = await getTranslations("dashboard");
  const data = await getDealerDashboard({
    id: session.user.id,
    role: session.user.role,
  });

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
      <div className="container-page py-8 sm:py-10">
        <div className="mt-0">
          <DealerDashboardClient
            initial={{
              profile: data.profile
                ? {
                    ...data.profile,
                    verifiedAt: data.profile.verifiedAt
                      ? data.profile.verifiedAt.toISOString()
                      : null,
                  }
                : null,
              inventory: data.inventory,
              subscription: data.subscription,
            }}
          />
        </div>
      </div>
    </div>
  );
}
