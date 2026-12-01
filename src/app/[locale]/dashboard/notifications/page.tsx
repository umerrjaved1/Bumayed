import { PageHeader } from "@/components/shared/page-header";
import { redirect } from "next/navigation";
import { getLocale, setRequestLocale, getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { Inbox } from "@/components/notifications/inbox";
import { isArabic } from "@/lib/locale";
import { listInbox } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";

/**
 * Link and status stored with the notification. Older listing notices only
 * kept listingId/status: they open My listings.
 */
function linkOf(data: unknown): { href: string | null; status: string | null } {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { href: null, status: null };
  }
  const d = data as Record<string, unknown>;
  const status = typeof d.status === "string" ? d.status : null;
  const href =
    typeof d.href === "string" && d.href.startsWith("/")
      ? d.href
      : typeof d.listingId === "string"
        ? "/dashboard/listings"
        : null;
  return { href, status };
}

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
        title={tdash("notificationsNav")}
        breadcrumb={[
          { label: tdash("title"), href: "/dashboard" },
          { label: tdash("notificationsNav") },
        ]}
      />
      <div className="container-page max-w-3xl py-8 sm:py-10">
        <div className="mt-0">
          <Inbox
            items={items.map((n) => ({
              id: n.id,
              title: isArabic(current) ? n.titleAr : n.titleEn,
              body: isArabic(current) ? n.bodyAr : n.bodyEn,
              read: !!n.readAt,
              createdAt: n.createdAt.toISOString(),
              ...linkOf(n.data),
            }))}
          />
        </div>
      </div>
    </div>
  );
}
