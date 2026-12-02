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
  const t = await getTranslations({ locale, namespace: "content.privacy" });
  return publicMetadata({
    locale,
    path: "/privacy",
    title: t("title"),
    description: await legalDescription(locale, "privacy"),
  });
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <ContentPage namespace="privacy">
      <LegalSections namespace="privacy" />
    </ContentPage>
  );
}
