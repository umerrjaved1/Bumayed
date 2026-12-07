import { notFound, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { ListingWizard } from "@/components/seller/listing-wizard";
import {
  getEditableListing,
  getPropertyAccess,
  type EditableListing,
} from "@/modules/listings/seller-service";
import type { GccCode } from "@/lib/gcc";

export const dynamic = "force-dynamic";

/**
 * Edit an ad in the same wizard used to post it: resubmit a draft or rejected
 * ad, or save changes to a live or paused one. Owner only.
 */
export default async function EditListingPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user)
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/dashboard/listings/${id}/edit`)}`,
    );

  let listing: EditableListing;
  try {
    listing = await getEditableListing(
      { id: session.user.id, role: session.user.role },
      id,
    );
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    // Pending, sold, expired… ads are not edited here: back to My listings.
    if (code === "NOT_EDITABLE") redirect(`/${locale}/dashboard/listings`);
    // Someone else's ad, or no such ad: do not reveal which.
    if (code === "NOT_FOUND" || code === "FORBIDDEN") notFound();
    throw err;
  }

  const propertyAccess = await getPropertyAccess({
    id: session.user.id,
    role: session.user.role,
  });

  return (
    <ListingWizard
      initial={listing}
      propertyAccess={propertyAccess}
      defaultCountry={listing.country as GccCode}
    />
  );
}
