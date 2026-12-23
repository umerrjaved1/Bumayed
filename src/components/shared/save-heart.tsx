"use client";

import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import { useFavorites } from "@/components/shared/favorites-provider";
import { cn } from "@/lib/utils";

/** Heart on the card photo: save without opening the ad. */
export function SaveHeart({
  listingId,
  title,
}: {
  listingId: string;
  title: string;
}) {
  const t = useTranslations("favorites");
  const favorites = useFavorites();
  if (!favorites) return null;
  const on = favorites.isSaved(listingId);
  return (
    <button
      type="button"
      onClick={() => void favorites.toggle(listingId)}
      disabled={favorites.pending(listingId)}
      aria-pressed={on}
      aria-label={`${on ? t("remove") : t("add")}: ${title}`}
      className={cn(
        "absolute end-2.5 top-2.5 z-10 in-data-[view=row]:end-[calc(50%+0.625rem)] grid size-9 place-items-center rounded-full bg-white/95 shadow-xs transition-colors hover:bg-white disabled:opacity-60",
        on ? "text-destructive" : "text-foreground/80 hover:text-foreground",
      )}
    >
      <Heart
        className={cn("size-[1.1rem]", on && "fill-current")}
        aria-hidden
      />
    </button>
  );
}
