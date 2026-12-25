import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const STEPS = [
  { art: "post", title: "howStep1Title", body: "howStep1Body" },
  { art: "connect", title: "howStep2Title", body: "howStep2Body" },
  { art: "deal", title: "howStep3Title", body: "howStep3Body" },
] as const;

/**
 * "Sell in 3 simple steps". The illustrations carry their own off-white
 * background, so each sits on a card of the same colour.
 */
export function SellSteps() {
  const t = useTranslations("home");

  return (
    <section className="border-t">
      <div className="container-page py-10 sm:py-14">
        <SectionHeading
          size="page"
          title={t("howItWorks")}
          subtitle={t("howSubtitle")}
        />

        <ol className="mt-6 grid gap-4 md:grid-cols-3 md:gap-12">
          {STEPS.map(({ art, title, body }, i) => (
            <li
              key={art}
              className="relative rounded-xl border bg-[#fcfaf8] p-4 text-center sm:p-5"
            >
              <div>
                <Image
                  src={`/brand/steps/${art}.webp`}
                  alt=""
                  width={480}
                  height={291}
                  quality={85}
                  sizes="(min-width: 48rem) 33vw, 24rem"
                  className="mx-auto h-auto w-full max-w-sm"
                />
              </div>
              {/* Dotted line to the next step, in the gap between cards */}
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className="absolute start-full top-1/2 hidden w-12 border-t-4 border-dotted border-accent md:block"
                />
              )}
              <h3 className="mt-3 font-heading text-lg font-bold text-primary">
                {t(title)}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t(body)}
              </p>
            </li>
          ))}
        </ol>

        <Button
          variant="accent"
          size="lg"
          className="mt-6"
          render={<Link href="/dashboard/listings/new" />}
        >
          {t("howCta")}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </Button>
      </div>
    </section>
  );
}
