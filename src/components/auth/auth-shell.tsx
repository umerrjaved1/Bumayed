import { BrandMark } from "@/components/layout/brand-mark";

/**
 * Centered card for every sign-in / sign-up / recovery screen. Quiet surface
 * background, one heading, consistent 44px fields and submit buttons.
 */
export function AuthShell({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Replaces the logo at the top of the card (for example a mail icon). */
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface">
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col px-4 py-8 sm:justify-center sm:py-14">
        <div className="rounded-xl border bg-card p-6 shadow-card sm:p-8">
          {icon ?? <BrandMark className="size-10" />}
          <h1 className="mt-5 font-heading text-2xl font-bold tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          )}
          <div className="mt-6 [&_[data-slot=button][type=submit]]:h-11 [&_[data-slot=input]]:h-11">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
