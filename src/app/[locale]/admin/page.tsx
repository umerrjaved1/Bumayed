import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/admin-guard";
import { getAdminDashboard } from "@/modules/admin/service";
import { Link } from "@/i18n/navigation";
import { formatLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await requireAdminPage(locale, "admin.dashboard");
  const t = await getTranslations("admin");
  const counts = await getAdminDashboard({
    id: session.user.id,
    role: session.user.role,
  });

  const tiles = [
    { key: "users", value: counts.users, href: "/admin/users" },
    { key: "dealers", value: counts.dealers, href: "/admin/dealers" },
    { key: "listings", value: counts.listings, href: "/admin/listings" },
    {
      key: "activeListings",
      value: counts.activeListings,
      href: "/admin/listings?status=ACTIVE",
    },
    {
      key: "pending",
      value: counts.pendingApprovals,
      href: "/admin/listings?status=PENDING",
    },
    {
      key: "reports",
      value: counts.reports,
      href: "/admin/reports?status=OPEN",
    },
    {
      key: "expired",
      value: counts.expiredListings,
      href: "/admin/listings?status=EXPIRED",
    },
    { key: "revenue", value: counts.revenueAed, href: "/admin/commercial" },
  ] as const;

  const nf = (n: number) => n.toLocaleString(formatLocale(locale));
  const engagement = [
    ["totalViews", counts.totalViews],
    ["totalCalls", counts.totalCalls],
    ["totalWhatsapp", counts.totalWhatsapp],
    ["totalShares", counts.totalShares],
    ["totalSaves", counts.totalSaves],
  ] as const;

  return (
    <div>
      <h2 className="sr-only">{t("dashboardHeading")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Link
            key={tile.key}
            href={tile.href}
            className="rounded-lg border bg-background/60 p-4 transition-colors hover:border-primary/40"
          >
            <p className="text-sm text-muted-foreground">
              {t(`stats.${tile.key}`)}
            </p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">
              {tile.key === "revenue"
                ? `AED ${tile.value.toLocaleString(formatLocale(locale))}`
                : tile.value.toLocaleString(formatLocale(locale))}
            </p>
          </Link>
        ))}
      </div>

      <section aria-labelledby="engagement-heading" className="mt-8">
        <h2 id="engagement-heading" className="text-lg font-semibold">
          {t("engagementHeading")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("engagementHint")}</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {engagement.map(([key, value]) => (
            <div key={key} className="rounded-lg border bg-background/60 p-4">
              <dt className="text-sm text-muted-foreground">
                {t(`stats.${key}`)}
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">
                {nf(value)}
              </dd>
            </div>
          ))}
        </dl>

        {counts.topListings.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">{t("topListings")}</caption>
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">
                    {t("topListings")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("stats.totalViews")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("stats.totalCalls")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("stats.totalWhatsapp")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("stats.totalShares")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("stats.totalSaves")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {counts.topListings.map((l) => (
                  <tr key={l.id}>
                    <td className="max-w-[260px] truncate px-3 py-2">
                      <Link
                        href={`/listings/${l.slug}`}
                        className="font-medium hover:text-primary hover:underline"
                      >
                        {l.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {nf(l.views)}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {nf(l.calls)}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {nf(l.whatsapp)}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {nf(l.shares)}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {nf(l.saves)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
