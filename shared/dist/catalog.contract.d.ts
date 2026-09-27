import { z } from "zod";
/**
 * The single frozen catalog contract (Phase 1, D-01/D-03).
 *
 * Lives in top-level `shared/` so BOTH workspaces import identical shapes:
 *  - shop-back validates at runtime with these schemas (D-03)
 *  - shop-front mock + real client produce/consume these shapes
 *
 * Pure zod only — NO @tanstack/*, NO typeorm, NO node-only modules — so it
 * compiles cleanly under both build toolchains.
 *
 * FROZEN cross-side decisions (do not change downstream):
 *  - D-06: `price` is z.number() and NON-nullable. A card always renders a price.
 *    The backend projection (Phase 6) computes it as basePrice when set, else the
 *    minimum active ProductVariant.price ("from" price); products with neither are
 *    excluded from the listing. The contract encodes only that a numeric price exists.
 *  - Decimal-as-string landmine: TypeORM returns `decimal` columns (basePrice, rating)
 *    as JS STRINGS at runtime; the FE mock emits numbers. The frozen wire shape is
 *    z.number() for both `price` and `rating`. The backend converts decimal strings to
 *    numbers in its projection mapper BEFORE calling .parse(). Do NOT use z.string() and
 *    do NOT use z.coerce.number() here — keep a plain z.number() so the FE mock validates
 *    without coercion and the BE owns the conversion at its boundary.
 */
/**
 * The lean catalog card — EXACTLY 9 fields (CONT-02). No category/variant/tag
 * fields, no basePrice, no internal ids. Internal columns must never appear here
 * (T-01-03): a card carrying a leaked internal field does not validate as a clean card.
 *
 * Nullability MUST match the entity: rating / reviewCount / primaryImageUrl are
 * nullable; flags (isFeatured / isTrending) and price / id / name / slug are non-null.
 */
export declare const CatalogProductCardSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    slug: z.ZodString;
    price: z.ZodNumber;
    primaryImageUrl: z.ZodNullable<z.ZodString>;
    rating: z.ZodNullable<z.ZodNumber>;
    reviewCount: z.ZodNullable<z.ZodNumber>;
    isFeatured: z.ZodBoolean;
    isTrending: z.ZodBoolean;
}, z.core.$strip>;
export type CatalogProductCard = z.infer<typeof CatalogProductCardSchema>;
/**
 * Generic page factory (CONT-01): the single CatalogPage<T> shape every consumer
 * keys off — `{ items: T[]; nextCursor: string | null; hasMore: boolean }`.
 *
 * `z.ZodType` is the correct generic bound for zod 4.2.1 (verified against the
 * installed package). zod 3's `ZodTypeAny` is NOT exported in zod 4.
 */
export declare const catalogPage: <T extends z.ZodType>(item: T) => z.ZodObject<{
    items: z.ZodArray<T>;
    nextCursor: z.ZodNullable<z.ZodString>;
    hasMore: z.ZodBoolean;
}, z.core.$strip>;
/**
 * TYPE helper so downstream code can name the page type generically without
 * re-deriving it from the factory each time.
 */
export type CatalogPage<T> = {
    items: T[];
    nextCursor: string | null;
    hasMore: boolean;
};
/**
 * Concrete page schema for the common case the mock and the real client share.
 */
export declare const CatalogProductCardPageSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        slug: z.ZodString;
        price: z.ZodNumber;
        primaryImageUrl: z.ZodNullable<z.ZodString>;
        rating: z.ZodNullable<z.ZodNumber>;
        reviewCount: z.ZodNullable<z.ZodNumber>;
        isFeatured: z.ZodBoolean;
        isTrending: z.ZodBoolean;
    }, z.core.$strip>>;
    nextCursor: z.ZodNullable<z.ZodString>;
    hasMore: z.ZodBoolean;
}, z.core.$strip>;
export type CatalogProductCardPage = CatalogPage<CatalogProductCard>;
/**
 * Lean category shape for the landing-feed Categories rail (Phase 4).
 *
 * Mirrors ONLY the backend Category entity's public fields (id, name, slug) —
 * deliberately omits description / parent / children so the rail payload stays
 * small (T-04-04) and the rail never depends on deep category relations. This is
 * a separate schema from the frozen 9-field CatalogProductCard, which is NOT
 * touched by this addition.
 */
export declare const CategoryRailItemSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    slug: z.ZodString;
}, z.core.$strip>;
export type CategoryRailItem = z.infer<typeof CategoryRailItemSchema>;
/**
 * One item returned by the structured catalog search seam
 * (GET /products/search).
 *
 * A SUPERSET of the lean 9-field card: the search projection additionally
 * carries `description` and `attributes` because the AI/RAG layer reads both
 * from this very same endpoint (see docs/ai-integration.md). The storefront
 * search page still hands an item straight to the card renderer — the extra
 * keys are validated here and simply unused there.
 *
 * Egress rules inherited from the frozen card above (do NOT change):
 *  - `price` / `rating` are z.number(): the backend converts the decimal
 *    columns (which arrive as STRINGS from TypeORM raw queries) to numbers
 *    BEFORE calling .parse(). No z.coerce here.
 *  - `description` / `attributes` are nullable, mirroring the entity columns
 *    (products may be created without either).
 */
export declare const ProductSearchItemSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    slug: z.ZodString;
    price: z.ZodNumber;
    primaryImageUrl: z.ZodNullable<z.ZodString>;
    rating: z.ZodNullable<z.ZodNumber>;
    reviewCount: z.ZodNullable<z.ZodNumber>;
    isFeatured: z.ZodBoolean;
    isTrending: z.ZodBoolean;
    description: z.ZodNullable<z.ZodString>;
    attributes: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
export type ProductSearchItem = z.infer<typeof ProductSearchItemSchema>;
/**
 * The search seam returns a PLAIN bounded array — deliberately NOT the
 * cursor-paginated CatalogPage wrapper (same structural separation the feed
 * rails use). The result size is capped by the endpoint's `limit` bound.
 */
export declare const ProductSearchResultSchema: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    slug: z.ZodString;
    price: z.ZodNumber;
    primaryImageUrl: z.ZodNullable<z.ZodString>;
    rating: z.ZodNullable<z.ZodNumber>;
    reviewCount: z.ZodNullable<z.ZodNumber>;
    isFeatured: z.ZodBoolean;
    isTrending: z.ZodBoolean;
    description: z.ZodNullable<z.ZodString>;
    attributes: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>>;
export type ProductSearchResult = z.infer<typeof ProductSearchResultSchema>;
/**
 * One purchasable variant of a product, as the product-detail page needs it.
 *
 * Mirrors ONLY the ProductVariant entity's public columns — deliberately omits
 * `reservedStock`, `imageIds`, `productId` and the timestamps so the payload
 * stays small and no internal column can leak (same egress rule as the card).
 *
 * Decimal-as-string landmine: `price` / `compareAtPrice` are z.number() and the
 * backend converts the decimal STRINGS it reads from TypeORM into numbers at its
 * boundary BEFORE calling .parse(). Do NOT add z.coerce here.
 */
export declare const ProductVariantItemSchema: z.ZodObject<{
    id: z.ZodString;
    sku: z.ZodString;
    options: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    price: z.ZodNumber;
    compareAtPrice: z.ZodNullable<z.ZodNumber>;
    stock: z.ZodNumber;
}, z.core.$strip>;
export type ProductVariantItem = z.infer<typeof ProductVariantItemSchema>;
/**
 * The product-detail payload (GET /products/:slug) behind the product page.
 *
 * A SUPERSET of the search item (itself a superset of the lean 9-field card):
 * the detail surface additionally carries the aggregate `totalStock`, the real
 * `category` relation (the same lean { id, name, slug } the categories rail
 * uses) and the selectable `variants`.
 *
 * `price` follows the SAME "from" price rule as the catalog listing and the cart
 * (D-06): basePrice when set, else the minimum active variant price. A product
 * with neither is NOT addressable and the backend answers 404 — so a card the
 * user can click always resolves.
 */
export declare const ProductDetailSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    slug: z.ZodString;
    price: z.ZodNumber;
    primaryImageUrl: z.ZodNullable<z.ZodString>;
    rating: z.ZodNullable<z.ZodNumber>;
    reviewCount: z.ZodNullable<z.ZodNumber>;
    isFeatured: z.ZodBoolean;
    isTrending: z.ZodBoolean;
    description: z.ZodNullable<z.ZodString>;
    attributes: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    totalStock: z.ZodNumber;
    category: z.ZodNullable<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        slug: z.ZodString;
    }, z.core.$strip>>;
    variants: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        sku: z.ZodString;
        options: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        price: z.ZodNumber;
        compareAtPrice: z.ZodNullable<z.ZodNumber>;
        stock: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type ProductDetail = z.infer<typeof ProductDetailSchema>;
