import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const STEPS = [
  { art: "post", title: "howStep1Title", body: "howStep1Body" },
  { art: "connect", title: "howStep2Title", body: "howStep2Body" },
  { art: "deal", title: "howStep3Title", body: "howStep3Body" },
] as const;

/**
 * "Sell in 3 simple steps". The illustrations carry their own off-white
 * background, so the section is painted the same colour.
 */
export function SellSteps() {
  const t = useTranslations("home");

  return (
    <section className="border-t bg-[#fcfaf8]">
      <div className="container-page py-10 text-center sm:py-14">
        <h2 className="font-heading text-2xl font-bold tracking-tight text-primary sm:text-4xl">
          {t("howItWorks")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-lg">
          {t("howSubtitle")}
        </p>

        <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-12">
          {STEPS.map(({ art, title, body }, i) => (
            <li key={art} className="mx-auto w-full max-w-sm">
              <div className="relative">
                <Image
                  src={`/brand/steps/${art}.webp`}
                  alt=""
                  width={480}
                  height={291}
                  quality={85}
                  sizes="(min-width: 48rem) 33vw, 24rem"
                  className="h-auto w-full"
                />
                {/* Dotted line to the next step, in the gap between columns */}
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute start-full top-1/2 hidden w-12 border-t-4 border-dotted border-accent md:block"
                  />
                )}
              </div>
              <h3 className="mt-3 font-heading text-lg font-bold text-primary lg:text-2xl">
                {t(title)}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground lg:text-base">
                {t(body)}
              </p>
            </li>
          ))}
        </ol>

        <Button
          variant="accent"
          size="lg"
          className="mt-8"
          render={<Link href="/dashboard/listings/new" />}
        >
          {t("howCta")}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </Button>
      </div>
    </section>
  );
}
