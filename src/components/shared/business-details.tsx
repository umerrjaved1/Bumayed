import { getTranslations } from "next-intl/server";

/** Legal name, trade licence and address, as required for UAE e-commerce sites. */
export async function BusinessDetails({ className }: { className?: string }) {
  const t = await getTranslations("business");
  const rows = [
    ["legalNameLabel", "legalName"],
    ["typeLabel", "type"],
    ["licenceLabel", "licence"],
    ["registerLabel", "register"],
    ["addressLabel", "address"],
  ] as const;

  return (
    <section className={className} aria-labelledby="business-details">
      <h2 id="business-details">{t("title")}</h2>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        {rows.map(([label, value]) => (
          <div key={value} className="contents">
            <dt className="text-muted-foreground">{t(label)}</dt>
            <dd className="font-medium text-foreground">{t(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
