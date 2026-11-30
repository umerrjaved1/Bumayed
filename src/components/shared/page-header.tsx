import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

/**
 * One page-title pattern for browse, content and account pages: optional
 * breadcrumb, a single h1, a short description and right-aligned actions.
 * Sits on the quiet `surface` band so the content below reads as the focus.
 */
export function PageHeader({
  title,
  description,
  breadcrumb,
  breadcrumbLabel,
  actions,
  children,
  width = "page",
  className,
}: {
  title: string;
  description?: string;
  breadcrumb?: Crumb[];
  breadcrumbLabel?: string;
  actions?: React.ReactNode;
  /** Extra row under the title (for example category tabs). */
  children?: React.ReactNode;
  /** `narrow` for reading pages (legal, FAQ). */
  width?: "page" | "narrow";
  className?: string;
}) {
  const t = useTranslations("detail");
  return (
    <header className={cn("border-b bg-surface", className)}>
      <div
        className={cn(
          "container-page pt-5 pb-6 sm:pt-7 sm:pb-8",
          width === "narrow" && "max-w-3xl",
        )}
      >
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label={breadcrumbLabel ?? t("breadcrumb")} className="mb-3">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              {breadcrumb.map((c, i) => {
                const last = i === breadcrumb.length - 1;
                return (
                  <li
                    key={`${c.label}-${i}`}
                    className="inline-flex items-center gap-1.5"
                  >
                    {c.href && !last ? (
                      <Link
                        href={c.href}
                        className="rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline"
                      >
                        {c.label}
                      </Link>
                    ) : (
                      <span
                        aria-current={last ? "page" : undefined}
                        className={last ? "text-foreground" : undefined}
                      >
                        {c.label}
                      </span>
                    )}
                    {!last && (
                      <ChevronRight
                        className="size-3.5 shrink-0 rtl:rotate-180"
                        aria-hidden
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl leading-tight font-bold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            {description && (
              <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground sm:text-base">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
          )}
        </div>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </header>
  );
}
