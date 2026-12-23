import { getImageProps } from "next/image";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { VehicleCategoryCode } from "@/modules/listings/types";

/**
 * Category tile: a photo filling the card, with the name and live ad count on
 * it (the count is optional). Each category has two crops (/brand/category-<key>-phone and -wide), and
 * the browser downloads only the one that fits the screen.
 */
export function CategoryCard({
  category,
  href,
  title,
  countLabel,
}: {
  category: VehicleCategoryCode;
  href: string;
  title: string;
  countLabel?: string;
}) {
  const common = { alt: "", quality: 85 } as const;
  const {
    props: { srcSet: wide },
  } = getImageProps({
    ...common,
    src: `/brand/category-${category}-wide.webp`,
    width: 728,
    height: 968,
    sizes: "16rem",
  });
  const { props: phone } = getImageProps({
    ...common,
    src: `/brand/category-${category}-phone.webp`,
    width: 940,
    height: 864,
    sizes: "(min-width: 40rem) 50vw, 100vw",
  });

  return (
    <Link
      href={href}
      className="group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-2xl bg-ink text-white shadow-raised outline-offset-2 transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <picture>
        <source media="(min-width: 64rem)" srcSet={wide} sizes="16rem" />
        <img
          {...phone}
          alt=""
          className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      </picture>
      {/* Keeps white text readable on any photo */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-linear-to-t from-ink via-ink/60 to-transparent"
      />

      <div className="flex items-end justify-between gap-2 p-2.5 sm:p-5">
        <div className="min-w-0">
          <h3 className="font-heading text-sm leading-tight font-bold sm:text-2xl lg:text-xl">
            {title}
          </h3>
          {countLabel && (
            <p className="text-xs font-bold text-accent tabular-nums sm:mt-1 sm:text-lg">
              {countLabel}
            </p>
          )}
        </div>
        <ArrowRight
          className="size-4 shrink-0 transition-[translate] duration-300 group-hover:translate-x-1 sm:size-6 rtl:rotate-180 rtl:group-hover:-translate-x-1"
          aria-hidden
        />
      </div>
    </Link>
  );
}
