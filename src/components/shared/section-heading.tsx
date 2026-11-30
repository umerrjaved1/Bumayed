import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Section title row used across the homepage, detail page and account pages. */
export function SectionHeading({
  title,
  subtitle,
  action,
  as: Tag = "h2",
  className,
  children,
}: {
  title: React.ReactNode;
  subtitle?: string;
  action?: { href: string; label: string };
  as?: "h2" | "h3";
  className?: string;
  /** Custom trailing control (instead of a link `action`). */
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <Tag className="font-heading text-xl leading-tight font-bold tracking-tight sm:text-2xl">
          {title}
        </Tag>
        {subtitle && (
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          {action.label}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </Link>
      )}
      {children}
    </div>
  );
}
