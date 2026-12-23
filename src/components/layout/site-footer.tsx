import { getTranslations } from "next-intl/server";
import { Languages, MessageCircle, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { selectedCountry } from "@/lib/country";
import { BrandMark } from "@/components/layout/brand-mark";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tn = await getTranslations("nav");
  const tb = await getTranslations("common");
  const tc = await getTranslations("categories");
  const th = await getTranslations("home");
  const tbiz = await getTranslations("business");
  const whatsapp = (await getTranslations("content.contact"))("whatsapp");
  let country: Awaited<ReturnType<typeof selectedCountry>> = "AE";
  try {
    country = await selectedCountry();
  } catch (error) {
    console.warn("Footer is showing without location data.", error);
  }
  // Number plates are issued per UAE emirate, so only the UAE (or all of the GCC) lists them.
  const showPlates = country === undefined || country === "AE";

  const columns = [
    {
      title: t("categories"),
      links: [
        { href: "/cars", label: tc("cars") },
        { href: "/motorcycles", label: tc("motorcycles") },
        { href: "/boats", label: tc("boats") },
        ...(showPlates ? [{ href: "/plates", label: tc("plates") }] : []),
        { href: "/property", label: tc("property") },
        { href: "/mobile-numbers", label: tc("mobile-numbers") },
      ],
    },
    {
      title: t("quickLinks"),
      links: [
        { href: "/about", label: tn("about") },
        { href: "/pricing", label: tn("pricing") },
        { href: "/faq", label: tn("faq") },
        { href: "/contact", label: tn("contact") },
      ],
    },
    {
      title: t("legal"),
      links: [
        { href: "/terms", label: tn("terms") },
        { href: "/privacy", label: tn("privacy") },
      ],
    },
  ] as const;

  return (
    <footer
      data-site-footer=""
      className="bg-ink pb-20 text-ink-foreground md:pb-0"
    >
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 sm:py-14 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg"
          >
            <BrandMark className="ring-1 ring-white/15" />
            <span className="font-heading text-xl font-extrabold tracking-tight">
              {tb("brand")}
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            {t("aboutBlurb")}
          </p>
          <ul className="mt-5 flex flex-col gap-2 text-sm text-white/75">
            <li className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" aria-hidden />
              {th("trustModerated")}
            </li>
            <li className="inline-flex items-center gap-2">
              <Languages className="size-4 text-accent" aria-hidden />
              {th("trustBilingual")}
            </li>
          </ul>
          <a
            href={`https://wa.me/${whatsapp.replace(/[\s+]/g, "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex min-h-11 items-center gap-2.5 rounded-lg bg-whatsapp px-3.5 text-sm font-semibold text-white transition-colors hover:bg-whatsapp-hover"
          >
            <MessageCircle className="size-5 shrink-0" aria-hidden />
            <span className="flex flex-col py-1.5 leading-tight">
              <span className="whitespace-nowrap">{t("whatsapp")}</span>
              <span
                dir="ltr"
                className="text-xs font-normal whitespace-nowrap text-white/85 rtl:text-end"
              >
                {whatsapp}
              </span>
            </span>
          </a>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold text-white">{col.title}</h2>
            <ul className="mt-4 space-y-1">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-8 items-center rounded-sm text-sm text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-1 py-5 text-xs text-white/60 sm:flex-row">
          <span className="text-center sm:text-start">
            {t("copyright", { year: new Date().getFullYear() })}{" "}
            <span className="block sm:inline">{tbiz("footerLine")}</span>
          </span>
          <span>{tb("tagline")}</span>
        </div>
      </div>
    </footer>
  );
}
