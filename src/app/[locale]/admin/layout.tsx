import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { AdminNav } from "@/components/admin/admin-nav";
import { privateRobots } from "@/lib/seo";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const dynamic = "force-dynamic";
export const metadata = privateRobots;

export default async function AdminLayout(
  props: LayoutProps<"/[locale]/admin">,
) {
  const { children } = props;
  const { locale } = await props.params;
  setRequestLocale(locale);
  const session = await requireAdminPage(locale);
  const t = await getTranslations("admin");
  const td = await getTranslations("dashboard");

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">{t("eyebrow")}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {/* Admins and moderators land here, not on /dashboard: sign out lives here too. */}
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden text-sm text-muted-foreground sm:inline">
            {session.user.name ?? session.user.email}
          </span>
          <SignOutButton label={td("signOut")} />
        </div>
      </div>
      <AdminNav role={session.user.role} userId={session.user.id} />
      <div className="mt-6">{children}</div>
    </div>
  );
}
