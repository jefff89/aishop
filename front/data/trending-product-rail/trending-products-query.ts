import { queryOptions } from "@tanstack/react-query";
import { getTrendingProducts } from "./trending-products";

export const trendingProductsQueryOptions = (limit: number) =>
  queryOptions({
    queryKey: ["products", "trending", limit],
    queryFn: () => getTrendingProducts(limit),
  });
