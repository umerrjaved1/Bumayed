import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { ListingWizard } from "@/components/seller/listing-wizard";
import { selectedCountry } from "@/lib/country";
import { getPropertyAccess } from "@/modules/listings/seller-service";

export const dynamic = "force-dynamic";

export default async function NewListingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/listings/new`)}`,
    );

  const propertyAccess = await getPropertyAccess({
    id: session.user.id,
    role: session.user.role,
  });
  return (
    <ListingWizard
      defaultCountry={(await selectedCountry()) ?? "AE"}
      propertyAccess={propertyAccess}
    />
  );
}
