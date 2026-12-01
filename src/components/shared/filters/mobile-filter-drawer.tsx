"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { FilterForm, type MakeOption, type RegionOption } from "./filter-form";
import type { ListingQuery, VehicleCategoryCode } from "@/modules/listings/types";

/**
 * Mobile filters live in a bottom sheet (playbook §6.2); desktop uses the
 * sidebar. The trigger shows how many filters are currently applied.
 */
export function MobileFilterDrawer({
  activeCount = 0,
  ...props
}: {
  category: VehicleCategoryCode;
  makes: MakeOption[];
  regions?: RegionOption[];
  values: ListingQuery;
  activeCount?: number;
}) {
  const t = useTranslations("filters");
  const [open, setOpen] = useState(false);
  // Focus the sheet heading rather than the keyword box, so phones don't
  // pop the keyboard up over the filters the moment the sheet opens.
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            className="relative h-10 shrink-0 lg:hidden"
            aria-label={t("showFilters")}
          />
        }
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {t("title")}
        {activeCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[0.7rem] font-bold text-primary-foreground tabular-nums">
            {activeCount}
          </span>
        )}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        initialFocus={headingRef}
        className="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-xl"
      >
        <div
          aria-hidden
          className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-foreground/15"
        />
        <SheetHeader className="border-b pt-2 pb-3">
          <SheetTitle
            ref={headingRef}
            tabIndex={-1}
            className="text-start font-heading text-lg font-bold outline-none"
          >
            {t("title")}
          </SheetTitle>
          {activeCount > 0 && (
            <SheetDescription className="text-start">
              {t("activeCount", { count: activeCount })}
            </SheetDescription>
          )}
        </SheetHeader>
        <div className="px-4 pt-4">
          <FilterForm {...props} onApplied={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
