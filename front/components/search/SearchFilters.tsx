"use client";

import type { CategoryRailItem } from "@shared/contract";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Search-page filter bar (text query, category, price range, rating floor).
 *
 * Presentational and fully controlled: the parent (`SearchView`) owns both the
 * input drafts and the URL state, so this component never talks to the router
 * or the query cache. Text/price edits arrive via change handlers and are
 * debounced upstream; category and rating commit immediately through the same
 * handler set.
 *
 * The category picker is a NATIVE `<select>` on purpose — it is keyboard- and
 * screen-reader-correct out of the box, needs no popup primitives, and keeps
 * the page free of new dependencies.
 */

// Rating floors offered as one-tap chips; "" means "any rating".
const RATING_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Any" },
  { value: "3", label: "3★ & up" },
  { value: "4", label: "4★ & up" },
  { value: "4.5", label: "4.5★ & up" },
];

// Visual parity with the shared Input primitive so controls line up in a row.
const CONTROL_CLASSES =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 md:text-sm";

export type SearchFiltersProps = {
  /** Draft (uncommitted) free-text query. */
  query: string;
  /** Committed category id ("" = all categories). */
  category: string;
  /** Draft min/max price as raw input strings ("" = unset). */
  minPrice: string;
  maxPrice: string;
  /** Committed rating floor ("" = any). */
  minRating: string;
  categories: CategoryRailItem[];
  categoriesPending: boolean;
  /** Client-side validation message for the price range, if any. */
  priceError: string | null;
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  onMinRatingChange: (value: string) => void;
  onClear: () => void;
  /** Flush any pending debounce immediately (form submit / Enter). */
  onSubmit: () => void;
};

export default function SearchFilters({
  query,
  category,
  minPrice,
  maxPrice,
  minRating,
  categories,
  categoriesPending,
  priceError,
  hasActiveFilters,
  onQueryChange,
  onCategoryChange,
  onMinPriceChange,
  onMaxPriceChange,
  onMinRatingChange,
  onClear,
  onSubmit,
}: SearchFiltersProps) {
  return (
    <section
      role="search"
      aria-label="Product search"
      className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          // Enter in the text field commits immediately instead of waiting out
          // the debounce window.
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search products by name or description…"
              aria-label="Search products"
              className="h-9 pl-9"
            />
          </div>
          <Button type="submit" className="h-9 w-full sm:w-auto">
            <Search data-icon="inline-start" />
            Search
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="search-category">Category</Label>
            <select
              id="search-category"
              value={category}
              onChange={(event) => onCategoryChange(event.target.value)}
              className={`${CONTROL_CLASSES} cursor-pointer`}
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            {categoriesPending && (
              <p className="text-xs text-zinc-400">Loading categories…</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="search-min-price">Min price ($)</Label>
            <Input
              id="search-min-price"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={minPrice}
              onChange={(event) => onMinPriceChange(event.target.value)}
              placeholder="0"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="search-max-price">Max price ($)</Label>
            <Input
              id="search-max-price"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={maxPrice}
              onChange={(event) => onMaxPriceChange(event.target.value)}
              placeholder="Any"
            />
          </div>

          <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
            <legend className="p-0 text-sm leading-none font-medium select-none">
              Rating
            </legend>
            <div className="flex flex-wrap gap-1.5 pt-1.5">
              {RATING_OPTIONS.map((option) => {
                const isActive = minRating === option.value;
                return (
                  <button
                    key={option.value || "any"}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onMinRatingChange(option.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? "border-brand-blue bg-brand-blue text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        {priceError && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {priceError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          <p className="text-xs text-zinc-500">
            Filters live in the URL, so a search can be shared or bookmarked.
          </p>
          {hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={onClear}>
              <X data-icon="inline-start" />
              Clear all
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
