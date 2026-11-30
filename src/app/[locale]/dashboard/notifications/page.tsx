import { PageHeader } from "@/components/shared/page-header";
import { redirect } from "next/navigation";
import { getLocale, setRequestLocale, getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { Inbox } from "@/components/notifications/inbox";
import { listInbox } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/notifications`)}`,
    );
  const items = await listInbox(session.user.id);
  const current = await getLocale();
  const tdash = await getTranslations("dashboard");

  return (
    <div>
      <PageHeader
        title={current === "ar" ? "الإشعارات" : "Notifications"}
        breadcrumb={[
          { label: tdash("title"), href: "/dashboard" },
          { label: current === "ar" ? "الإشعارات" : "Notifications" },
        ]}
      />
      <div className="container-page max-w-3xl py-8 sm:py-10">
        <div className="mt-0">
          <Inbox
            items={items.map((n) => ({
              id: n.id,
              title: current === "ar" ? n.titleAr : n.titleEn,
              body: current === "ar" ? n.bodyAr : n.bodyEn,
              read: !!n.readAt,
              createdAt: n.createdAt.toISOString(),
            }))}
          />
        </div>
      </div>
    </div>
  );
}
