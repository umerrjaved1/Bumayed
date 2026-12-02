import { getTranslations } from "next-intl/server";

export type LegalSection = { h: string; p?: string[]; list?: string[] };

/** Numbered sections for Terms and Privacy, read from `content.<namespace>.sections`. */
export async function LegalSections({
  namespace,
}: {
  namespace: "terms" | "privacy";
}) {
  const t = await getTranslations(`content.${namespace}`);
  const sections = t.raw("sections") as LegalSection[];

  return (
    <>
      <p className="text-sm text-muted-foreground">{t("updated")}</p>
      {sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p?.map((para) => (
            <p key={para}>{para}</p>
          ))}
          {s.list && (
            <ul>
              {s.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}

/** First paragraph of the first section, for the page's meta description. */
export async function legalDescription(
  locale: string,
  namespace: "terms" | "privacy",
) {
  const t = await getTranslations({
    locale,
    namespace: `content.${namespace}`,
  });
  const first = (t.raw("sections") as LegalSection[])[0];
  return (first?.p?.[0] ?? first?.list?.[0] ?? "").slice(0, 160);
}
