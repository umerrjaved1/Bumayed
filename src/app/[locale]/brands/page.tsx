import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BrandGrid } from "@/components/shared/brand-grid";
import { publicMetadata } from "@/lib/seo";
import { getCachedMakesForCategory } from "@/modules/listings/cache";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return publicMetadata({
    locale,
    path: "/brands",
    title: t("allBrands"),
    description: t("allBrandsDescription"),
  });
}

export default async function BrandsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const makes = (await getCachedMakesForCategory("cars"))
    .map((m) => m.name)
    .filter((name) => name !== "Other");

  return (
    <div className="container-page py-10 sm:py-14">
      <h1 className="font-heading text-2xl font-bold tracking-tight text-primary sm:text-3xl">
        {t("allBrands")}
      </h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {t("allBrandsDescription")}
      </p>
      <BrandGrid makes={makes} />
    </div>
  );
}
