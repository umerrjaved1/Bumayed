import type { LucideIcon } from "lucide-react";
import { SearchX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/**
 * "Nothing here" panel that always offers a way forward: a primary next
 * step, an optional secondary one, and room for suggestions.
 */
export function EmptyState({
  title,
  body,
  actionLabel,
  actionHref,
  secondaryLabel,
  secondaryHref,
  icon: Icon = SearchX,
  children,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  icon?: LucideIcon;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-surface px-6 py-12 text-center sm:py-16">
      <span className="grid size-12 place-items-center rounded-full bg-primary/[0.08] text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h2 className="mt-4 font-heading text-lg font-bold">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{body}</p>
      {children}
      {((actionLabel && actionHref) || (secondaryLabel && secondaryHref)) && (
        <div className="mt-6 flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row">
          {actionLabel && actionHref && (
            <Button size="lg" render={<Link href={actionHref} />}>
              {actionLabel}
            </Button>
          )}
          {secondaryLabel && secondaryHref && (
            <Button
              variant="outline"
              size="lg"
              render={<Link href={secondaryHref} />}
            >
              {secondaryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
