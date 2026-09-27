import {
  ProductDetailSchema,
  type ProductDetail,
} from "@shared/contract";
import { get } from "@/utils/fetch";

/**
 * Product-detail read (GET /products/:slug) behind the product page.
 *
 * SERVER-ONLY: `@/utils/fetch` reaches for `next/headers` (the httpOnly session
 * cookie), so this module is imported by the `/products/[slug]` server
 * component and never by a client component.
 *
 * A missing, inactive, or price-less slug answers 404 upstream; that is not an
 * error worth throwing at the page, so it collapses to `null` and the page
 * renders `notFound()` (a real 404 status, not an empty 200). Any other failure
 * (network, contract drift) also resolves to `null` and is logged, mirroring the
 * `getCart` seam.
 */
export async function getProductDetail(
  slug: string,
): Promise<ProductDetail | null> {
  try {
    const res = await get(`products/${encodeURIComponent(slug)}`);
    if (!res.ok) {
      return null;
    }
    return ProductDetailSchema.parse(await res.json());
  } catch (error) {
    console.error("[product] getProductDetail failed:", error);
    return null;
  }
}
