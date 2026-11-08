import { get } from "@/utils/fetch";
import { CatalogProductCardPageSchema, CategoryRailItemSchema } from "@shared/contract";
import { z } from "zod";
import { ProductAdmin } from "@/components/admin/ProductAdmin";

export default async function AdminProductsPage() {
  let products: any[] = [];
  let categories: any[] = [];
  try {
    const res = await get("products?limit=48");
    if (res.ok) {
      const parsed = CatalogProductCardPageSchema.parse(await res.json());
      products = parsed.items;
    }
  } catch {}
  try {
    const res = await get("products/categories");
    if (res.ok) {
      categories = z.array(CategoryRailItemSchema).parse(await res.json());
    }
  } catch {}
  return <ProductAdmin products={products} categories={categories} />;
}