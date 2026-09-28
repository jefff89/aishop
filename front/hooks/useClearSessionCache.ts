"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Returns a callback that empties the React Query cache.
 *
 * Sessions are not interchangeable: every cache entry was fetched with the
 * signed-in user's httpOnly cookie, so once the account changes those entries
 * belong to the previous one. They also *look* fresh — `staleTime` is one
 * minute in `app/providers.tsx` — which is what let the previous user's cart
 * survive a sign-out/sign-in: the shared ['cart'] entry kept its value, so
 * nothing refetched, and the cart page's server-fetched `initialData` was
 * ignored because the entry already existed. A manual reload only "fixed" it by
 * discarding the whole client, cache included.
 *
 * Call this on every auth transition, before the new session's components
 * mount, so they start from an empty cache and fetch as the new user.
 */
export function useClearSessionCache() {
  const queryClient = useQueryClient();

  return useCallback(() => {
    queryClient.clear();
  }, [queryClient]);
}
