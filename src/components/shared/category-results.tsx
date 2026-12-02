import { getLocale, getTranslations } from "next-intl/server";
import { buildQueryString, parseListingQuery } from "@/modules/listings/query";
import { selectedCountry } from "@/lib/country";
import { getRegionsWithCities } from "@/modules/locations/service";
import {
  getKeywordMatchesElsewhere,
  searchPublicListings,
} from "@/modules/listings/service";
import { getCachedMakesForCategory } from "@/modules/listings/cache";
import { Link } from "@/i18n/navigation";
import type {
  SearchParamsInput,
  VehicleCategoryCode,
} from "@/modules/listings/types";
import { FilterForm } from "@/components/shared/filters/filter-form";
import { MobileFilterDrawer } from "@/components/shared/filters/mobile-filter-drawer";
import { SortSelect } from "@/components/shared/sort-select";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { ListingCard } from "@/components/shared/listing-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

const CATEGORIES = ["cars", "motorcycles", "boats", "plates"] as const;

function flatten(sp: SearchParamsInput): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val) out[k] = val;
  }
  return out;
}

export async function CategoryResults({
  category,
  searchParams,
}: {
  category: VehicleCategoryCode;
  searchParams: SearchParamsInput;
}) {
  const tc = await getTranslations("categories");
  const tr = await getTranslations("results");
  const tn = await getTranslations("nav");
  const terr = await getTranslations("errors");

  const query = parseListingQuery(
    searchParams,
    category,
    await selectedCountry(),
  );
  const [{ items, total, page, totalPages }, makes, regions] =
    await Promise.all([
      searchPublicListings(query),
      getCachedMakesForCategory(category),
      // Regions of the browsed country; none when browsing the whole GCC.
      query.country ? getRegionsWithCities(query.country) : Promise.resolve([]),
    ]);
  // Nothing here for this keyword: point to the categories where it does match.
  const elsewhere =
    items.length === 0 && query.keyword
      ? await getKeywordMatchesElsewhere(query.keyword, category)
      : [];
  const locale = await getLocale();
  const flat = flatten(searchParams);
  // Plain <a> links bypass the i18n router, so the locale prefix is added here.
  const basePath = `/${locale}/${category}`;
  // Remount the filter forms when the query changes so they never show stale values.
  const filterKey = JSON.stringify(flat);
  const activeFilters = Object.keys(flat).filter(
    (k) => k !== "sort" && k !== "page",
  ).length;

  return (
    <div>
      <PageHeader
        title={tc(category)}
        description={tc(`${category}Description`)}
        breadcrumb={[{ label: tn("home"), href: "/" }, { label: tc(category) }]}
      >
        {/* Category switcher: underlined tabs, current one carries the result count */}
        <nav
          aria-label={tr("browse")}
          className="-mx-4 scrollbar-none overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <ul className="flex min-w-max gap-1 border-b">
            {CATEGORIES.map((c) => (
              <li key={c}>
                <Link
                  href={`/${c}`}
                  aria-current={c === category ? "page" : undefined}
                  className={
                    c === category
                      ? "-mb-px inline-flex h-11 items-center gap-2 border-b-2 border-accent px-3 text-sm font-semibold text-foreground"
                      : "-mb-px inline-flex h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  }
                >
                  {tc(c)}
                  {c === category && (
                    <span className="rounded-md bg-primary/[0.08] px-1.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
                      {total}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      <div className="container-page grid gap-8 pb-16 lg:mt-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label={tr("filtersTitle")}>
          <div className="sticky top-24 rounded-xl border bg-card">
            <h2 className="border-b px-5 py-4 font-heading text-base font-bold">
              {tr("filtersTitle")}
            </h2>
            <div className="p-5">
              <FilterForm
                key={filterKey}
                category={category}
                makes={makes}
                regions={regions}
                values={query}
              />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          {/* Toolbar: sticky under the header on phones, inline on desktop */}
          <div className="sticky top-16 z-30 -mx-4 flex items-center gap-2 border-b bg-background px-4 py-2.5 sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
            <MobileFilterDrawer
              key={filterKey}
              category={category}
              makes={makes}
              regions={regions}
              values={query}
              activeCount={activeFilters}
            />
            <p
              className="hidden flex-1 text-sm text-muted-foreground sm:block"
              aria-live="polite"
            >
              {tr("count", { count: total })}
            </p>
            <SortSelect
              category={category}
              value={query.sort}
              currentParams={flat}
              className="min-w-0 flex-1 sm:w-52 sm:flex-none"
            />
          </div>
          <p className="mt-3 text-sm text-muted-foreground sm:hidden">
            {tr("count", { count: total })}
          </p>

          {items.length === 0 ? (
            <div className="mt-4 sm:mt-6">
              <EmptyState
                title={tr("noResultsTitle")}
                body={tr("noResultsBody")}
                actionLabel={tr("clearFilters")}
                actionHref={`/${category}`}
                secondaryLabel={terr("goHome")}
                secondaryHref="/"
              >
                {elsewhere.length > 0 && (
                  <ul className="mt-4 flex flex-wrap justify-center gap-2">
                    {elsewhere.map(({ category: other, count }) => (
                      <li key={other}>
                        <Button
                          variant="outline"
                          render={
                            <Link
                              href={`/${other}?keyword=${encodeURIComponent(query.keyword ?? "")}`}
                            />
                          }
                        >
                          {tr("foundElsewhere", {
                            count,
                            category: tc(other),
                          })}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </EmptyState>
            </div>
          ) : (
            <>
              {/* Keeps heading order h1 > h2 > h3 (card titles) on phones, where the filters h2 is hidden */}
              <h2 className="sr-only">{tr("count", { count: total })}</h2>
              <ul className="mt-3 grid gap-4 sm:mt-5 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {items.map((listing, i) => (
                  <li key={listing.slug} className="h-full">
                    <ListingCard listing={listing} priority={i < 3} />
                  </li>
                ))}
              </ul>
            </>
          )}

          <PaginationControls
            page={page}
            totalPages={totalPages}
            hrefForPage={(p) =>
              `${basePath}${buildQueryString(flat, { page: p })}`
            }
            labels={{
              previous: tr("previous"),
              next: tr("next"),
              previousPage: tr("previousPage"),
              nextPage: tr("nextPage"),
            }}
          />
        </div>
      </div>
    </div>
  );
}
