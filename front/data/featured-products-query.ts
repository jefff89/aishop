import { queryOptions } from "@tanstack/react-query";
import { getFeaturedProducts } from "./featured-products";

export const featuredProductsQueryOptions = (limit: number) =>
  queryOptions({
    queryKey: ["products", "featured", limit],
    queryFn: () => getFeaturedProducts(limit),
  });
