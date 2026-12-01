import { getLocale, getTranslations } from "next-intl/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sanitizeRichText } from "@/modules/content/sanitize";
import { PageHeader } from "@/components/shared/page-header";
import { isArabic } from "@/lib/locale";

/** Reading-page title band, shared with the browse and account pages. */
function ContentHeader({ title }: { title: string }) {
  return <PageHeader title={title} width="narrow" />;
}

/** Long-form typography for CMS and draft copy (no typography plugin needed). */
const PROSE =
  "text-[0.95rem] leading-relaxed text-foreground/90 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:mb-1.5 [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:ps-5 [&>*:first-child]:mt-0";

/** Shared shell for About/FAQ/Terms/Privacy/Contact. Published DB copy replaces the draft. */
export async function ContentPage({
  namespace,
  children,
}: {
  namespace: string;
  children: React.ReactNode;
}) {
  const page = await prisma.contentPage.findUnique({ where: { slug: namespace } });
  if (page?.status === "PUBLISHED") {
    const locale = await getLocale();
    const title = isArabic(locale) ? page.titleAr : page.titleEn;
    const body = sanitizeRichText(isArabic(locale) ? page.bodyAr : page.bodyEn);
    return (
      <div>
        <ContentHeader title={title} />
        <div className="container-page max-w-3xl py-8 sm:py-12">
          <article
            className={PROSE}
            dangerouslySetInnerHTML={{ __html: body }}
          />
        </div>
      </div>
    );
  }

  const t = await getTranslations(`content.${namespace}`);
  const tc = await getTranslations("content");

  return (
    <div>
      <ContentHeader title={t("title")} />
      <div className="container-page max-w-3xl py-8 sm:py-12">
        <Alert className="border-warning/50 bg-warning/10">
          <Info className="size-4" aria-hidden />
          <AlertDescription>{tc("draftNotice")}</AlertDescription>
        </Alert>
        <article className={`mt-6 ${PROSE}`}>{children}</article>
      </div>
    </div>
  );
}
