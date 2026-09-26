import { queryOptions } from "@tanstack/react-query";
import { getCart } from "@/data/cart/cart";

/** Single source of truth for the cart cache key shared by reads + mutations. */
export const CART_QUERY_KEY = ["cart"] as const;

/**
 * Cart query bound to the `getCart` server action. Every mutation writes the
 * fresh cart straight into this key via `setQueryData`, so the header badge and
 * the cart page update together without a refetch.
 */

// This says:
// When somebody wants to read the cart, use the cache key ["cart"], and if the data isn't available/fresh, obtain it using getCart().
export const cartQueryOptions = () =>
  queryOptions({
    queryKey: CART_QUERY_KEY,
    queryFn: () => getCart(),
  });
