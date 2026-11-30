import { BadgeCheck, Languages, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/layout/brand-mark";

const POINTS = [
  { icon: ShieldCheck, key: "panelPoint1" },
  { icon: BadgeCheck, key: "panelPoint2" },
  { icon: Languages, key: "panelPoint3" },
] as const;

/**
 * Midnight brand column beside sign-in and sign-up. On a phone it collapses
 * to a short line so the form stays above the fold.
 */
export async function AuthPanel({ intent }: { intent: "login" | "register" }) {
  const t = await getTranslations("auth");
  const brand = await getTranslations("meta");

  return (
    <div>
      <div className="flex items-center gap-3">
        <BrandMark className="size-10" />
        <span className="font-heading text-lg font-bold tracking-tight">
          {brand("brand")}
        </span>
      </div>

      <p className="mt-10 hidden text-sm font-medium text-ink-foreground/70 lg:block">
        {t("panelKicker")}
      </p>
      <p className="mt-3 hidden font-heading text-3xl font-bold tracking-tight text-balance lg:block">
        {intent === "register" ? t("panelRegisterTitle") : t("panelTitle")}
      </p>
      <p className="mt-3 hidden max-w-sm text-sm leading-relaxed text-ink-foreground/75 lg:block">
        {intent === "register" ? t("panelRegisterBody") : t("panelBody")}
      </p>

      <ul className="mt-8 hidden space-y-3.5 lg:block">
        {POINTS.map(({ icon: Icon, key }) => (
          <li key={key} className="flex items-start gap-3 text-sm">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-ink-foreground/10">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="pt-1 leading-snug text-ink-foreground/90">
              {t(key)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
