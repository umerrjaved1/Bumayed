import { Fragment } from "react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

type PaginationControlsProps = {
  page: number;
  totalPages: number;
  /** Base path with current filters serialized, e.g. `/cars?make=Nissan` */
  hrefForPage: (page: number) => string;
  labels: {
    previous: string;
    next: string;
    previousPage: string;
    nextPage: string;
  };
};

/** Server-rendered pagination — plain links so pages are bookmarkable (§6.2). */
export function PaginationControls({
  page,
  totalPages,
  hrefForPage,
  labels,
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  // Compact window: current ±2, always first/last
  const pages = new Set<number>([1, totalPages]);
  for (let p = page - 2; p <= page + 2; p++) {
    if (p >= 1 && p <= totalPages) pages.add(p);
  }
  const sorted = [...pages].sort((a, b) => a - b);

  return (
    <Pagination className="mt-8">
      <PaginationContent>
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious
              href={hrefForPage(page - 1)}
              text={labels.previous}
              aria-label={labels.previousPage}
              className="[&_svg]:rtl:rotate-180"
            />
          </PaginationItem>
        )}
        {sorted.map((p, i) => (
          <Fragment key={p}>
            {i > 0 && sorted[i - 1] < p - 1 && (
              <PaginationItem>
                <span className="px-2 text-muted-foreground">…</span>
              </PaginationItem>
            )}
            <PaginationItem>
              <PaginationLink href={hrefForPage(p)} isActive={p === page}>
                {p}
              </PaginationLink>
            </PaginationItem>
          </Fragment>
        ))}
        {page < totalPages && (
          <PaginationItem>
            <PaginationNext
              href={hrefForPage(page + 1)}
              text={labels.next}
              aria-label={labels.nextPage}
              className="[&_svg]:rtl:rotate-180"
            />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
