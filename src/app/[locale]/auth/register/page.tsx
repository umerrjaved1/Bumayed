import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthPanel } from "@/components/auth/auth-panel";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { visitorGccCountry } from "@/lib/geo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return { title: t("createAccount") };
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  const { locale } = await params;
  const { type } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("auth");
  const country = await visitorGccCountry();

  return (
    <AuthShell
      title={t("createAccount")}
      subtitle={t("registerSubtitle")}
      panel={<AuthPanel intent="register" />}
    >
      <RegisterForm
        initialType={type === "dealer" ? "dealer" : "individual"}
        defaultDial={country.dial}
      />
    </AuthShell>
  );
}
