import { queryOptions } from "@tanstack/react-query";
import { searchProducts, type ProductSearchFilters } from "./search";

/**
 * Cache key for the search seam. The filter set rides INSIDE the key, so each
 * distinct filter combination is cached independently and switching back to a
 * previous filter is instant (no refetch within `staleTime`).
 */
export const SEARCH_QUERY_KEY = ["products", "search"] as const;

// The endpoint clamps `limit` to 20 (ProductSearchQueryDto @Max(20)) — asking
// for more would be rejected with a 400, so request exactly the maximum the
// seam allows to fill the grid in one round-trip.
export const SEARCH_RESULT_LIMIT = 20;

/**
 * Shared query factory for the search page. Kept separate from the landing
 * page's ['catalog'] infinite query on purpose: search is a bounded,
 * filter-driven list, not a cursor stream.
 */
export const searchQueryOptions = (filters: ProductSearchFilters) =>
  queryOptions({
    queryKey: [...SEARCH_QUERY_KEY, filters],
    queryFn: () =>
      searchProducts({ ...filters, limit: SEARCH_RESULT_LIMIT }),
  });
