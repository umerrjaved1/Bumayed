import { cn } from "@/lib/utils";

/**
 * BuMayed mark: a forward-leaning gold "B" with two speed streaks off its
 * stem, on a midnight tile. Motion for a motors marketplace, kept to two
 * shapes so it still reads at favicon size. Same artwork as `app/icon.svg`.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center overflow-hidden rounded-[28%] bg-primary text-accent dark:bg-primary-foreground",
        className,
      )}
    >
      <svg viewBox="0 0 48 48" className="size-full" fill="currentColor">
        <g transform="translate(3.5 0) translate(0 24) skewX(-12) translate(0 -24)">
          <path
            fillRule="evenodd"
            d="M15 10H26.5A6.75 6.75 0 0 1 30.9 21.86A7.25 7.25 0 0 1 27.25 38H15Z M19.5 14.5H26.25A3 3 0 0 1 26.25 20.5H19.5Z M19.5 26.5H27A3.5 3.5 0 0 1 27 33.5H19.5Z"
          />
          <path
            opacity={0.6}
            d="M5 11.6L12.5 10V14.5L5 12.9A.65.65 0 0 1 5 11.6Z M2.5 35.1L12.5 33.5V38L2.5 36.4A.65.65 0 0 1 2.5 35.1Z"
          />
        </g>
      </svg>
    </span>
  );
}
