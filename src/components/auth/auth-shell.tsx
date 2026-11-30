import { BrandMark } from "@/components/layout/brand-mark";

/**
 * Minimal auth layout: plain page, one narrow centred column, no card.
 * The logo, a heading and the form; nothing else competes for attention.
 */
export function AuthShell({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Replaces the brand mark above the title (for example a mail icon). */
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 justify-center bg-background px-5 py-12 sm:py-20">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          {icon ?? <BrandMark className="mx-auto size-10" />}
          <h1 className="mt-6 font-heading text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>
        <div className="[&_[data-slot=input]]:h-11">{children}</div>
      </div>
    </div>
  );
}
