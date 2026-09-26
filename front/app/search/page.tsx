import type { Metadata } from "next";
import { Suspense } from "react";
import ProductCardSkeleton from "@/components/catalog/ProductCardSkeleton";
import SearchView from "@/components/search/SearchView";

export const metadata: Metadata = {
  title: "Search products",
  description:
    "Search the catalog by keyword, category, price, and rating, then add results straight to your cart.",
};

/**
 * /search — server shell around the client search experience.
 *
 * `SearchView` reads `useSearchParams()`, which must resolve under a Suspense
 * boundary for prerendering; the fallback mirrors the result grid geometry so
 * the swap causes no layout shift. The page itself carries only static chrome —
 * all filter and query state lives client-side, keyed off the URL.
 */
export default function SearchPage() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Search
        </h1>
        <p className="text-sm text-zinc-500">
          Find products by keyword, category, price, or rating — then add them
          straight to your cart.
        </p>
      </header>

      <Suspense
        fallback={
          <div
            role="status"
            aria-busy="true"
            className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
            <span className="sr-only">Loading search…</span>
          </div>
        }
      >
        <SearchView />
      </Suspense>
    </main>
  );
}
