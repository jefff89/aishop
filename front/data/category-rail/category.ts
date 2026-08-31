import { z } from "zod";
import { clientFetch } from "@/utils/client-fetch";
import {
  CategoryRailItemSchema,
  type CategoryRailItem,
} from "@shared/contract";

export async function getCategories(): Promise<CategoryRailItem[]> {
  const res = await clientFetch(`products/categories`);

  if (!res.ok) {
    throw new Error(`Failed to fetch categories: ${res.status}`);
  }

  return z.array(CategoryRailItemSchema).parse(await res.json());
}
