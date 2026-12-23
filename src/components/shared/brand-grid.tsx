import Image from "next/image";
import { Link } from "@/i18n/navigation";

/** Makes with their own logo in public/brand/makes; others get their initial. */
const LOGOS: Record<string, string> = {
  Audi: "audi",
  BMW: "bmw",
  BYD: "byd",
  Bentley: "bentley",
  Cadillac: "cadillac",
  Chevrolet: "chevrolet",
  Dodge: "dodge",
  Ford: "ford",
  GAC: "gac",
  GMC: "gmc",
  Geely: "geely",
  Honda: "honda",
};

export const FEATURED_BRANDS = Object.keys(LOGOS);

export function BrandGrid({ makes }: { makes: string[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
      {makes.map((make) => (
        <li key={make}>
          <Link
            href={`/cars?make=${encodeURIComponent(make)}`}
            className="flex h-full flex-col items-center gap-2 rounded-xl border bg-surface px-2 py-4 transition-colors hover:border-accent sm:py-5"
          >
            <span className="flex h-12 w-full items-center justify-center sm:h-16">
              {LOGOS[make] ? (
                // The name below already labels the link.
                <Image
                  src={`/brand/makes/${LOGOS[make]}.webp`}
                  alt=""
                  width={120}
                  height={64}
                  className="h-auto max-h-full w-auto max-w-[85%] object-contain"
                />
              ) : (
                <span
                  aria-hidden
                  className="grid size-12 place-items-center rounded-full border bg-card font-heading text-lg font-bold text-primary"
                >
                  {make.charAt(0)}
                </span>
              )}
            </span>
            <span
              dir="ltr"
              className="max-w-full truncate text-sm font-bold text-primary sm:text-base"
            >
              {make}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
