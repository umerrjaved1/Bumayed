import { BrandMark } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils";

/**
 * Card for every sign-in / sign-up / recovery screen.
 * Sign-in and sign-up pass a brand panel; recovery stays a single centered card.
 */
export function AuthShell({
  title,
  subtitle,
  icon,
  panel,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Replaces the logo at the top of the card (for example a mail icon). */
  icon?: React.ReactNode;
  /** Brand column shown beside the card on sign-in and sign-up. */
  panel?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface">
      <div
        className={cn(
          panel
            ? "lg:grid lg:grid-cols-2 lg:items-stretch"
            : "mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col px-4 py-8 sm:justify-center sm:py-14",
        )}
      >
        {panel && (
          <aside className="bg-ink text-ink-foreground lg:sticky lg:top-16 lg:flex lg:h-[calc(100dvh-4rem)] lg:items-center">
            <div className="mx-auto w-full max-w-md px-5 py-4 sm:px-8 lg:px-12 lg:py-10 xl:px-16">
              {panel}
            </div>
          </aside>
        )}

        <div
          className={cn(
            panel
              ? "flex px-4 py-6 sm:px-8 sm:py-10 lg:items-center lg:px-12 lg:py-14 xl:px-16"
              : "contents",
          )}
        >
          <div
            className={cn(
              "w-full rounded-xl border bg-card shadow-card",
              panel
                ? "mx-auto max-w-md p-5 sm:p-8 lg:shadow-raised"
                : "p-6 sm:p-8",
            )}
          >
            {panel ? null : (icon ?? <BrandMark className="size-10" />)}
            <h1
              className={cn(
                "font-heading text-2xl font-bold tracking-tight",
                panel ? undefined : "mt-5",
              )}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            )}
            <div className="mt-6 [&_[data-slot=button][type=submit]]:h-11 [&_[data-slot=input]]:h-11">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
