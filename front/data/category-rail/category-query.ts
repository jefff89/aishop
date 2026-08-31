import { queryOptions } from "@tanstack/react-query";
import { getCategories } from "./category";

export const categoriesRailQueryOptions = () =>
  queryOptions({
    queryKey: ["products", "categories"],
    queryFn: () => getCategories(),
  });
