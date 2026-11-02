"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import SearchFilters from "./SearchFilters";
import SearchResults from "./SearchResults";
import { categoriesRailQueryOptions } from "@/data/category-rail/category-query";
import type { ProductSearchFilters } from "@/data/search/search";
import VisualSearch from "@/components/search/VisualSearch";
/**
 * /search — the interactive search page.
 *
 * The URL is the SINGLE SOURCE OF TRUTH for filters (?q=&category=&minPrice=
 * &maxPrice=&minRating=): results read from it, so a search is shareable,
 * bookmarkable, and survives Back/Forward. Typing is mirrored into a local
 * draft and debounced into the URL (a keystroke must not fire a request), while
 * the discrete controls (category, rating chips, clear) commit immediately.
 *
 * Two guards keep the draft/URL dance honest:
 *  - `pushedRef` records the key we just wrote, so the sync effect can tell our
 *    own push apart from an external navigation and only reset the draft for
 *    the latter (never clobbering in-flight typing).
 *  - `liveRef` exposes the latest values to the debounce timer and the
 *    imperative handlers, so neither has to re-arm on every render.
 */

// How long a keystroke settles before the URL (and the query) updates.
const DEBOUNCE_MS = 350;

// Minimal `URLSearchParams`-shaped surface (works for the readonly instance
// returned by useSearchParams()).
type ParamsLike = { get(name: string): string | null };

/** The five params this page owns, in a stable serialization order. */
type SearchValues = {
  q: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  minRating: string;
};

/** The text/price fields the user types into (committed via debounce). */
type DraftValues = Pick<SearchValues, "q" | "minPrice" | "maxPrice">;

function draftKey(values: DraftValues): string {
  return [values.q, values.minPrice, values.maxPrice].join("\u0000");
}

/** Params -> URL query string. Empty values are omitted, never sent as "". */
function serialize(values: SearchValues): string {
  const qs = new URLSearchParams();
  if (values.q) qs.set("q", values.q);
  if (values.category) qs.set("category", values.category);
  if (values.minPrice) qs.set("minPrice", values.minPrice);
  if (values.maxPrice) qs.set("maxPrice", values.maxPrice);
  if (values.minRating) qs.set("minRating", values.minRating);
  return qs.toString();
}

function readValues(params: ParamsLike): SearchValues {
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    minPrice: params.get("minPrice") ?? "",
    maxPrice: params.get("maxPrice") ?? "",
    minRating: params.get("minRating") ?? "",
  };
}

/** Raw input -> number for the API; "" / non-numeric resolves to undefined. */
function parseAmount(raw: string): number | undefined {
  if (raw.trim() === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

/**
 * Client-side validation for the price range. Non-empty values must be finite,
 * non-negative, and ordered (min <= max) — otherwise the API would 400 or
 * silently return nothing without an explanation.
 */
function rangeError(minRaw: string, maxRaw: string): string | null {
  const min = minRaw.trim() === "" ? undefined : Number(minRaw);
  const max = maxRaw.trim() === "" ? undefined : Number(maxRaw);

  if (
    (min !== undefined && !Number.isFinite(min)) ||
    (max !== undefined && !Number.isFinite(max))
  ) {
    return "Enter a valid price.";
  }
  if ((min !== undefined && min < 0) || (max !== undefined && max < 0)) {
    return "Prices must be 0 or more.";
  }
  if (min !== undefined && max !== undefined && max < min) {
    return "Max price must be greater than or equal to min price.";
  }
  return null;
}

export default function SearchView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Canonical filter state — derived from the URL on every navigation.
  const values = useMemo(() => readValues(searchParams), [searchParams]);

  // Local draft for the three typed fields (debounced into the URL).
  const [draft, setDraft] = useState<DraftValues>(() => ({
    q: values.q,
    minPrice: values.minPrice,
    maxPrice: values.maxPrice,
  }));

  const priceError = useMemo(
    () => rangeError(draft.minPrice, draft.maxPrice),
    [draft.minPrice, draft.maxPrice],
  );

  // Latest state for the debounce timer and the imperative handlers — keeps
  // both stable so effects don't re-arm on every render.
  const liveRef = useRef({ values, draft, priceError });
  liveRef.current = { values, draft, priceError };

  // Draft key of the URL write WE initiated (null otherwise) — consumed by the
  // sync effect below so our own push never clobbers in-flight typing.
  const pushedRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filters = useMemo<ProductSearchFilters>(
    () => ({
      query: values.q.trim() || undefined,
      categoryId: values.category || undefined,
      minPrice: parseAmount(values.minPrice),
      maxPrice: parseAmount(values.maxPrice),
      minRating: parseAmount(values.minRating),
    }),
    [values],
  );

  const hasActiveFilters =
    values.q !== "" ||
    values.category !== "" ||
    values.minPrice !== "" ||
    values.maxPrice !== "" ||
    values.minRating !== "";

  const categoriesQuery = useQuery(categoriesRailQueryOptions());

  /** Overlay `patch` on the live state and write the result into the URL. */
  const pushWith = useCallback(
    (patch: Partial<SearchValues>) => {
      const {
        values: current,
        draft: currentDraft,
        priceError: error,
      } = liveRef.current;

      const next: SearchValues = {
        q: currentDraft.q,
        category: current.category,
        // Never propagate an invalid range — hold the last VALID URL values so
        // the results stay coherent while the input shows its error.
        minPrice: error ? current.minPrice : currentDraft.minPrice,
        maxPrice: error ? current.maxPrice : currentDraft.maxPrice,
        minRating: current.minRating,
        ...patch,
      };

      const search = serialize(next);
      if (search === serialize(current)) return;

      // Did I change the URL, or did something else change it?
      // That's what pushedRef helps answer.
      pushedRef.current = draftKey(next);
      router.replace(search ? `/search?${search}` : "/search", {
        scroll: false,
      });
    },
    [router],
  );

  // Align the draft with the URL — but only for navigations we did NOT cause:
  // our own push is recorded in pushedRef and skipped, so a keystroke that
  // lands between the push and the URL commit is never reverted. External
  // navigation (Back/Forward, a shared link, Clear) resets the inputs.
  useEffect(() => {
    const urlKey = draftKey(values);
    if (pushedRef.current === urlKey) {
      pushedRef.current = null;
      return;
    }
    setDraft((current) =>
      draftKey(current) === urlKey
        ? current
        : { q: values.q, minPrice: values.minPrice, maxPrice: values.maxPrice },
    );
  }, [values]);

  // Debounce typed edits into the URL. Reading through liveRef keeps the timer
  // closure fresh, so the effect only re-arms when the draft actually changes.
  const typedKey = draftKey(draft);
  useEffect(() => {
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      pushWith({});
    }, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [typedKey, pushWith]);

  const onQueryChange = useCallback(
    (q: string) => setDraft((current) => ({ ...current, q })),
    [],
  );
  const onMinPriceChange = useCallback(
    (minPrice: string) => setDraft((current) => ({ ...current, minPrice })),
    [],
  );
  const onMaxPriceChange = useCallback(
    (maxPrice: string) => setDraft((current) => ({ ...current, maxPrice })),
    [],
  );
  const onCategoryChange = useCallback(
    (category: string) => pushWith({ category }),
    [pushWith],
  );
  const onMinRatingChange = useCallback(
    (minRating: string) => pushWith({ minRating }),
    [pushWith],
  );

  const onClear = useCallback(() => {
    // Reset the draft directly as well: the pushedRef guard skips the
    // URL-driven sync for our own write, so the inputs must not keep stale text.
    setDraft({ q: "", minPrice: "", maxPrice: "" });
    pushWith({
      q: "",
      category: "",
      minPrice: "",
      maxPrice: "",
      minRating: "",
    });
  }, [pushWith]);

  // Enter / the Search button: cancel the pending debounce and commit now.
  const onSubmit = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pushWith({});
  }, [pushWith]);

  return (
    <div className="flex flex-col gap-6">
      <VisualSearch />
      <SearchFilters
        query={draft.q}
        category={values.category}
        minPrice={draft.minPrice}
        maxPrice={draft.maxPrice}
        minRating={values.minRating}
        categories={categoriesQuery.data ?? []}
        categoriesPending={categoriesQuery.isPending}
        priceError={priceError}
        hasActiveFilters={hasActiveFilters}
        onQueryChange={onQueryChange}
        onCategoryChange={onCategoryChange}
        onMinPriceChange={onMinPriceChange}
        onMaxPriceChange={onMaxPriceChange}
        onMinRatingChange={onMinRatingChange}
        onClear={onClear}
        onSubmit={onSubmit}
      />

      <SearchResults
        filters={filters}
        hasActiveFilters={hasActiveFilters}
        onClear={onClear}
      />
    </div>
  );
}
