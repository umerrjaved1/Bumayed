import { cn } from "@/lib/utils";

/**
 * BuMayed mark: a gold lowercase "b" whose bowl is a tyre (tread and white
 * hub) on a midnight tile. The tread is drawn in the tile colour, so it always
 * reads `--mark-tile`; override that variable rather than the background.
 * Same artwork as `app/icon.svg` and `public/brand/bumayed-logo.svg`.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center overflow-hidden rounded-[27%] bg-(--mark-tile) text-accent [--mark-tile:var(--primary)] dark:[--mark-tile:var(--primary-foreground)]",
        className,
      )}
    >
      <svg viewBox="0 0 48 48" className="size-full" fill="none">
        <rect x="11" y="8.5" width="5.75" height="27" rx="2.875" fill="currentColor" />
        <circle cx="25.75" cy="27.5" r="9" stroke="currentColor" strokeWidth="5.75" />
        <circle
          cx="25.75"
          cy="27.5"
          r="9"
          stroke="var(--mark-tile)"
          strokeWidth="1.1"
          strokeDasharray="1.5 2.034"
        />
        <circle cx="25.75" cy="27.5" r="2.6" fill="white" />
      </svg>
    </span>
  );
}
