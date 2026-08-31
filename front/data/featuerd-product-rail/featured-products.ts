import { z } from "zod";
import { clientFetch } from "@/utils/client-fetch";
import {
  CatalogProductCardSchema,
  type CatalogProductCard,
} from "@shared/contract";

export async function getFeaturedProducts(
  limit = 10,
): Promise<CatalogProductCard[]> {
  const res = await clientFetch(`products/featured?limit=${limit}`);

  if (!res.ok) {
    throw new Error(`Failed to fetch featured products: ${res.status}`);
  }

  return z.array(CatalogProductCardSchema).parse(await res.json());
}
