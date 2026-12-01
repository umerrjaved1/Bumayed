"use client";

import { useTranslations } from "next-intl";
import { Check, Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { VehicleCategoryCode } from "@/modules/listings/types";

export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 5000;

/**
 * Tips beside the description box: what buyers in this category want to
 * read, what to leave out, and a one-click outline to fill in.
 */
export function DescriptionGuide({
  category,
  description,
  onInsertOutline,
}: {
  category: VehicleCategoryCode;
  description: string;
  onInsertOutline: (outline: string) => void;
}) {
  const t = useTranslations("wizard.guide");
  const tips = t.raw(`tips.${category}`) as string[];
  const avoid = t.raw("avoid") as string[];
  const length = description.trim().length;

  return (
    <div className="space-y-3">
      <p
        className={
          length > 0 && length < DESCRIPTION_MIN
            ? "text-xs text-destructive"
            : "text-xs text-muted-foreground"
        }
        aria-live="polite"
      >
        {t("count", { count: length, max: DESCRIPTION_MAX, min: DESCRIPTION_MIN })}
      </p>

      <section
        aria-labelledby="description-guide-title"
        className="rounded-xl border bg-muted/40 p-4 text-sm"
      >
        <h3
          id="description-guide-title"
          className="flex items-center gap-2 font-semibold"
        >
          <Lightbulb className="size-4 text-accent" aria-hidden />
          {t("title")}
        </h3>
        <p className="mt-1 text-muted-foreground">{t("intro")}</p>

        <ul className="mt-3 space-y-1.5">
          {tips.map((tip) => (
            <li key={tip} className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        <p className="mt-3 font-medium">{t("avoidTitle")}</p>
        <ul className="mt-1.5 space-y-1.5">
          {avoid.map((tip) => (
            <li key={tip} className="flex gap-2 text-muted-foreground">
              <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={length > 0}
            onClick={() => onInsertOutline(t(`outline.${category}`))}
          >
            {t("insertOutline")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {length > 0 ? t("outlineOnlyEmpty") : t("outlineHint")}
          </span>
        </div>
      </section>
    </div>
  );
}
