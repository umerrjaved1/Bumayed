import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { ContentPage } from "@/components/shared/content-page";
import {
  LegalSections,
  legalDescription,
} from "@/components/shared/legal-sections";
import { publicMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "content.terms" });
  return publicMetadata({
    locale,
    path: "/terms",
    title: t("title"),
    description: await legalDescription(locale, "terms"),
  });
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <ContentPage namespace="terms">
      <LegalSections namespace="terms" />
    </ContentPage>
  );
}
