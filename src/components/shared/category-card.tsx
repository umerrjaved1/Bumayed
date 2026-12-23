import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type CategoryCardProps = {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  image?: string;
  /** Shown instead of a photo, e.g. a sample number plate. */
  visual?: React.ReactNode;
  countLabel?: string;
  /** Kept for API compatibility; the whole tile is the link. */
  ctaLabel?: string;
  className?: string;
};

/** Category tile: photo on top, name + live ad count below. */
export function CategoryCard({
  href,
  icon: Icon,
  title,
  description,
  image,
  visual,
  countLabel,
  className,
}: CategoryCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] duration-200 hover:border-primary/30 hover:shadow-raised",
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[linear-gradient(135deg,var(--surface),var(--secondary))]">
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : visual ? (
          <div aria-hidden className="grid h-full place-items-center px-3">
            {visual}
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 items-start gap-2 p-3 sm:gap-3 sm:p-4">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-primary/[0.07] text-primary sm:size-9">
          <Icon className="size-4 sm:size-[1.1rem]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-start justify-between gap-2 font-heading text-[0.9375rem] leading-snug font-bold sm:text-base">
            <span className="min-w-0">{title}</span>
            <ArrowRight
              className="mt-0.5 hidden size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary sm:block rtl:rotate-180"
              aria-hidden
            />
          </h3>
          {countLabel && (
            <p className="text-sm font-medium text-muted-foreground tabular-nums">
              {countLabel}
            </p>
          )}
          <p className="mt-1 hidden text-sm text-muted-foreground lg:block">
            <span className="line-clamp-2">{description}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}
