import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Bell,
  Heart,
  LayoutList,
  Package,
  Plus,
  Receipt,
  ShieldCheck,
  Store,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { listMyListings } from "@/modules/listings/seller-service";
import { prisma } from "@/lib/prisma";
import { isEmailDeliveryConfigured } from "@/lib/email";
import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user) {
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard`)}`,
    );
  }

  const t = await getTranslations("dashboard");
  const [listings, account] = await Promise.all([
    listMyListings({ id: session.user.id, role: session.user.role }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, emailVerifiedAt: true },
    }),
  ]);
  // Only nag when a link can actually be delivered; otherwise there is nothing to do.
  const needsEmailVerification =
    !!account?.email && !account.emailVerifiedAt && isEmailDeliveryConfigured();

  const tiles = [
    {
      href: "/dashboard/listings",
      icon: LayoutList,
      title: t("listings"),
      body: t("listingCount", { count: listings.length }),
      cta: t("manageListings"),
    },
    {
      href: "/dashboard/favorites",
      icon: Heart,
      title: t("favoritesNav"),
      cta: t("viewFavorites"),
    },
    {
      href: "/dashboard/payments",
      icon: Receipt,
      title: t("paymentsNav"),
      cta: t("paymentsNav"),
    },
    {
      href: "/dashboard/notifications",
      icon: Bell,
      title: t("notificationsNav"),
      cta: t("notificationsNav"),
    },
    ...(session.user.role === "DEALER"
      ? [
          {
            href: "/dashboard/dealer",
            icon: Store,
            title: t("dealerNav"),
            cta: t("dealerNav"),
          },
          {
            href: "/dashboard/packages",
            icon: Package,
            title: t("packagesNav"),
            cta: t("packagesNav"),
          },
        ]
      : []),
    ...(session.user.role === "MODERATOR" || session.user.role === "SUPER_ADMIN"
      ? [
          {
            href: "/admin",
            icon: ShieldCheck,
            title: t("adminNav"),
            cta: t("adminNav"),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title={t("title")}
        description={t("welcome", { name: session.user.name ?? "there" })}
        actions={
          <Button
            variant="accent"
            size="lg"
            render={<Link href="/dashboard/listings/new" />}
          >
            <Plus className="size-4" strokeWidth={2.5} aria-hidden />
            {t("postAd")}
          </Button>
        }
      />
      <div className="container-page py-8 sm:py-10">
        {needsEmailVerification && account?.email && (
          <div className="mb-6 [&>*]:mt-0">
            <VerifyEmailBanner email={account.email} />
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="grid gap-3 sm:grid-cols-2">
            {tiles.map(({ href, icon: Icon, title, body, cta }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="group flex h-full items-start gap-4 rounded-xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-raised"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/[0.07] text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-heading text-base font-bold">
                      {title}
                    </span>
                    {body && (
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {body}
                      </span>
                    )}
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      {cta}
                      <ArrowRight
                        className="size-4 rtl:rotate-180"
                        aria-hidden
                      />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <section
            aria-labelledby="account-heading"
            className="h-fit rounded-xl border bg-card"
          >
            <h2
              id="account-heading"
              className="border-b px-5 py-4 font-heading text-base font-bold"
            >
              {t("account")}
            </h2>
            <dl className="divide-y text-sm">
              {[
                { label: t("role"), value: session.user.role },
                { label: t("email"), value: session.user.email ?? "—" },
                { label: t("phone"), value: session.user.phone ?? "—" },
              ].map(({ label, value }) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-4 px-5 py-3"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="truncate font-medium" dir="auto">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="border-t p-4">
              <SignOutButton label={t("signOut")} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
