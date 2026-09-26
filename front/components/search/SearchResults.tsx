"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import ProductCard from "@/components/catalog/ProductCard";
import ProductCardSkeleton from "@/components/catalog/ProductCardSkeleton";
import Reveal from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { ProductSearchFilters } from "@/data/search/search";
import {
  SEARCH_RESULT_LIMIT,
  searchQueryOptions,
} from "@/data/search/search-query";

// Skeleton placeholders for the first paint of a filter set — mirrors the
// landing grid so the skeleton -> card swap is zero-CLS.
const INITIAL_SKELETON_COUNT = 8;

/**
 * Result surface for the search page: pending / error / empty / populated.
 *
 * `placeholderData: keepPreviousData` holds the previous filter set's results
 * on screen while the next one loads, so changing a filter never blanks the
 * grid; `isFetching` drives a lightweight "Updating…" affordance instead.
 *
 * Each result renders the shared `ProductCard`, which already carries the
 * `AddToCartButton` — search results are added to the cart through exactly the
 * same mutation + ['cart'] cache write as the landing catalog, so the header
 * badge stays in sync.
 */
export default function SearchResults({
  filters,
  hasActiveFilters,
  onClear,
}: {
  filters: ProductSearchFilters;
  hasActiveFilters: boolean;
  onClear: () => void;
}) {
  const { data, status, isFetching, refetch } = useQuery({
    ...searchQueryOptions(filters),
    placeholderData: keepPreviousData,
  });

  const items = data ?? [];

  if (status === "pending") {
    return (
      <div
        data-testid="search-skeleton"
        role="status"
        aria-busy="true"
        className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
      >
        {Array.from({ length: INITIAL_SKELETON_COUNT }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
        <span className="sr-only">Loading results…</span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-6 text-center"
      >
        <p className="text-sm font-medium text-red-800">
          Couldn&apos;t run that search.
        </p>
        {/* Fixed generic copy — never interpolate the caught error. */}
        <p className="mt-1 text-sm text-red-700">
          Please check your connection and try again.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => void refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const countLabel =
    items.length === 1 ? "1 result" : `${items.length} results`;

  return (
    <section
      aria-label="Search results"
      aria-busy={isFetching}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
          {items.length === 0 ? "No matching products" : countLabel}
        </h2>
        {isFetching && (
          <p
            role="status"
            aria-live="polite"
            className="text-sm text-zinc-500"
          >
            Updating results…
          </p>
        )}
      </div>

      {items.length === 0 ? (
        <Empty className="border border-zinc-200 bg-zinc-50">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search />
            </EmptyMedia>
            <EmptyTitle>Nothing matched those filters</EmptyTitle>
            <EmptyDescription>
              Try a broader keyword, a wider price range, or fewer filters.
            </EmptyDescription>
          </EmptyHeader>
          {hasActiveFilters && (
            <Button variant="outline" size="sm" onClick={onClear}>
              Clear filters
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {items.map((product, i) => (
              <Reveal key={product.id} index={i}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
          {items.length === SEARCH_RESULT_LIMIT && (
            <p className="text-center text-sm text-zinc-500">
              Showing the top {SEARCH_RESULT_LIMIT} matches — refine your
              keywords or filters to narrow it down.
            </p>
          )}
        </>
      )}
    </section>
  );
}
