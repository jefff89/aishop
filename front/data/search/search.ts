import {
  ProductSearchResultSchema,
  type ProductSearchResult,
} from "@shared/contract";
import { clientFetch } from "@/utils/client-fetch";

/**
 * Structured catalog search (GET /products/search).
 *
 * Mirrors the ProductSearchQueryDto param set: a free-text `query`, a
 * `categoryId` (the real Category relation), a `minPrice`/`maxPrice` range over
 * the resolved "from" price, a `minRating` floor and the page `limit`. Every
 * field is optional — omitted params are simply not serialized, so the
 * endpoint's own defaults apply.
 *
 * The response is validated against the frozen ProductSearchResult contract
 * before crossing into the UI (drift fails loud at the seam, not in a card).
 */
export type ProductSearchFilters = {
  query?: string;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  limit?: number;
};

export async function searchProducts(
  filters: ProductSearchFilters = {},
): Promise<ProductSearchResult> {
  const qs = new URLSearchParams();
  if (filters.query) qs.set("query", filters.query);
  if (filters.categoryId) qs.set("categoryId", filters.categoryId);
  if (filters.minPrice != null) qs.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice != null) qs.set("maxPrice", String(filters.maxPrice));
  if (filters.minRating != null) qs.set("minRating", String(filters.minRating));
  if (filters.limit != null) qs.set("limit", String(filters.limit));

  const search = qs.toString();
  const res = await clientFetch(
    search ? `products/search?${search}` : "products/search",
  );
  if (!res.ok) throw new Error(`product search failed: ${res.status}`);
  return ProductSearchResultSchema.parse(await res.json());
}
