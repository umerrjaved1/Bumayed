import { cn } from "@/lib/utils";
import type { GccCode } from "@/lib/gcc";
import {
  formatMobile,
  type MobileClass,
} from "@/modules/listings/mobile-numbers";

const SIZES = {
  sm: {
    box: "w-48 gap-2 rounded-xl p-3",
    chip: "h-5 w-7",
    meta: "text-[0.65rem]",
    number: "text-[1.35rem]",
  },
  lg: {
    box: "w-72 gap-4 rounded-2xl p-5 sm:w-96",
    chip: "h-8 w-11",
    meta: "text-xs sm:text-sm",
    number: "text-3xl sm:text-[2.5rem]",
  },
} as const;

/** The card's finish follows the class the seller gave the number. */
const CLASS_STYLE: Record<MobileClass, { card: string; tag: string }> = {
  diamond: {
    card: "bg-[linear-gradient(135deg,#0b1f3f,#1d3f73_55%,#0b1f3f)] text-white",
    tag: "bg-sky-200 text-sky-950",
  },
  platinum: {
    card: "bg-[linear-gradient(135deg,#2b303a,#545c6b_55%,#2b303a)] text-white",
    tag: "bg-slate-200 text-slate-900",
  },
  gold: {
    card: "bg-[linear-gradient(135deg,#141b2b,#2c3450_55%,#141b2b)] text-white",
    tag: "bg-accent text-accent-foreground",
  },
  silver: {
    card: "bg-[linear-gradient(135deg,#f8fafc,#dfe4ec_55%,#f8fafc)] text-neutral-900",
    tag: "bg-neutral-700 text-white",
  },
  regular: {
    card: "bg-white text-neutral-900",
    tag: "bg-neutral-200 text-neutral-800",
  },
};

/**
 * A SIM-card style picture of the number for sale, so these ads need no photo.
 * The number is always left-to-right; `label` is what screen readers hear.
 */
export function MobileNumberBadge({
  number,
  country,
  operator,
  numberClass,
  classLabel,
  size = "sm",
  label,
  className,
}: {
  /** Stored form: no country code, no leading 0. */
  number: string;
  country: GccCode;
  /** Operator name, already in the page language. */
  operator: string;
  numberClass: MobileClass;
  classLabel: string;
  size?: keyof typeof SIZES;
  label: string;
  className?: string;
}) {
  const s = SIZES[size];
  const style = CLASS_STYLE[numberClass];
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "inline-flex max-w-full flex-col shadow-[0_6px_18px_-8px_rgba(0,0,0,0.45)] ring-1 ring-black/10 select-none",
        // The clipped corner of a SIM card.
        "[clip-path:polygon(0_0,calc(100%-1.25rem)_0,100%_1.25rem,100%_100%,0_100%)]",
        style.card,
        s.box,
        className,
      )}
    >
      <div
        aria-hidden
        className={cn("flex items-center justify-between gap-2 pe-3", s.meta)}
      >
        <span className="truncate font-semibold tracking-wide">{operator}</span>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 font-bold",
            style.tag,
          )}
        >
          {classLabel}
        </span>
      </div>
      <div
        aria-hidden
        dir="ltr"
        className="flex items-center justify-between gap-2"
      >
        {/* Contact chip */}
        <span
          className={cn(
            "grid shrink-0 grid-cols-3 gap-px overflow-hidden rounded-md bg-amber-800/50 p-px",
            s.chip,
          )}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className="bg-[linear-gradient(135deg,#f6d98b,#c99a3d)]"
            />
          ))}
        </span>
        <span
          className={cn(
            "font-heading leading-none font-extrabold whitespace-nowrap tabular-nums",
            s.number,
          )}
        >
          {formatMobile(number, country)}
        </span>
      </div>
    </div>
  );
}
