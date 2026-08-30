// import { createFileRoute } from '@tanstack/react-router'
// import { catalogInfiniteQueryOptions } from '@/data/catalog.query'
// import {
//   categoriesRailQueryOptions,
//   featuredRailQueryOptions,
//   trendingRailQueryOptions,
// } from '@/data/feed.query'
import ProductGrid from "@/components/catalog/ProductGrid";
import LandingFeed from "@/components/feed/LandingFeed";

export default function App() {
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-8">
      <LandingFeed />
      <section>
        <h1 className="mb-6 text-2xl font-bold tracking-tight text-zinc-900">
          Catalog
        </h1>
        <ProductGrid />
      </section>
    </main>
  );
}
