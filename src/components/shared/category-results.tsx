import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { buildQueryString, parseListingQuery } from "@/modules/listings/query";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { selectedCountry } from "@/lib/country";
import { getRegionsWithCities } from "@/modules/locations/service";
import {
  getKeywordMatchesElsewhere,
  searchPublicListings,
} from "@/modules/listings/service";
import { getCachedMakesForCategory } from "@/modules/listings/cache";
import { Link } from "@/i18n/navigation";
import {
  ALL_CATEGORY_CODES,
  type SearchParamsInput,
  type VehicleCategoryCode,
} from "@/modules/listings/types";
import { FilterForm } from "@/components/shared/filters/filter-form";
import { MobileFilterDrawer } from "@/components/shared/filters/mobile-filter-drawer";
import { SortSelect } from "@/components/shared/sort-select";
import { ListingCard } from "@/components/shared/listing-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ListingFeed } from "@/components/shared/listing-feed";
import { listingItemProps } from "@/components/shared/listing-item";
import {
  ListingViewProvider,
  ListingViewToggle,
} from "@/components/shared/listing-view";
import { LISTING_VIEW_COOKIE, parseListingView } from "@/lib/listing-view";

const CATEGORIES = ALL_CATEGORY_CODES;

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
  const view = parseListingView(
    (await cookies()).get(LISTING_VIEW_COOKIE)?.value,
  );
  const flat = flatten(searchParams);
  // Plain <a> links bypass the i18n router, so the locale prefix is added here.
  const basePath = `/${locale}/${category}`;
  // What the browser asks for when loading more: the same search, including
  // the country, which the page may have taken from the visitor's cookie.
  const apiQuery = buildQueryString(flat, {
    category,
    country: query.country,
    page: undefined,
  }).slice(1);
  // Remount the filter forms when the query changes so they never show stale values.
  const filterKey = JSON.stringify(flat);
  const activeFilters = Object.keys(flat).filter(
    (k) => k !== "sort" && k !== "page",
  ).length;

  return (
    <div>
      {/* Where a swipe back up from the first ad lands (globals.css) */}
      <div data-feed-top="">
        <PageHeader
          title={tc(category)}
          description={tc(`${category}Description`)}
          breadcrumb={[
            { label: tn("home"), href: "/" },
            { label: tc(category) },
          ]}
        >
          {/* Category switcher: underlined tabs, current one carries the result count */}
          <nav
            aria-label={tr("browse")}
            className="-mx-4 scrollbar-none overflow-x-auto px-4 sm:mx-0 sm:px-0"
          >
            <ul className="flex min-w-max gap-1 border-b">
              {CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICONS[c];
                return (
                  <li key={c}>
                    <Link
                      href={`/${c}`}
                      aria-current={c === category ? "page" : undefined}
                      className={
                        c === category
                          ? "-mb-px inline-flex h-11 items-center gap-2 border-b-2 border-accent px-3 text-sm font-semibold text-foreground"
                          : "-mb-px inline-flex h-11 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                      }
                    >
                      <Icon className="size-4" aria-hidden />
                      {tc(c)}
                      {c === category && (
                        <span className="rounded-md bg-primary/[0.08] px-1.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
                          {total}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </PageHeader>
      </div>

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
          <ListingViewProvider initialView={view}>
            {/* Toolbar: sticky under the header on phones, inline on desktop */}
            <div className="listing-toolbar sticky top-16 z-30 -mx-4 flex items-center gap-2 border-b bg-background px-4 py-2.5 sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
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
            {items.length > 0 && <ListingViewToggle label={tr("changeView")} />}
            <p className="mt-3 text-sm text-muted-foreground sm:hidden">
              {tr("count", { count: total })}
            </p>

            {/* Arrived on a later page (shared link or search engine) */}
            {page > 1 && (
              <a
                href={`${basePath}${buildQueryString(flat, { page: undefined })}`}
                className="mt-3 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                {tr("fromStart")}
              </a>
            )}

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
                <ListingFeed
                  key={apiQuery + page}
                  query={apiQuery}
                  firstIds={items.map((l) => l.id)}
                  page={page}
                  totalPages={totalPages}
                  nextHref={`${basePath}${buildQueryString(flat, { page: page + 1 })}`}
                  labels={{
                    loadMore: tr("loadMore"),
                    loading: tr("loadingMore"),
                    failed: tr("loadFailed"),
                    retry: tr("retry"),
                    end: tr("allShown", { count: total }),
                  }}
                >
                  {items.map((listing, i) => (
                    <li key={listing.slug} {...listingItemProps(listing.id)}>
                      <ListingCard listing={listing} priority={i < 3} />
                    </li>
                  ))}
                </ListingFeed>
              </>
            )}
          </ListingViewProvider>
        </div>
      </div>
    </div>
  );
}
