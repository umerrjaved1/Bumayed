import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { PageHeader } from "@/components/shared/page-header";
import { ProfileForm } from "@/components/account/profile-form";
import { getMyProfile } from "@/modules/account/service";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user) {
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/profile`)}`,
    );
  }
  const [profile, t, td] = await Promise.all([
    getMyProfile(session.user.id),
    getTranslations("profile"),
    getTranslations("dashboard"),
  ]);

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        breadcrumb={[
          { label: td("title"), href: "/dashboard" },
          { label: t("title") },
        ]}
      />
      <div className="container-page max-w-3xl py-8 sm:py-10">
        <ProfileForm initial={profile} />
      </div>
    </div>
  );
}
