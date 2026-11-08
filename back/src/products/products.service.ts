import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Product } from './product.entity';
import { Tag } from 'src/tags/tags.entity';
import { Category } from 'src/categories/categories.entity';
import { Repository } from 'typeorm';
import { z } from 'zod';
import {
  CatalogProductCardPageSchema,
  CatalogProductCardSchema,
  CategoryRailItemSchema,
  ProductDetailSchema,
  ProductSearchResultSchema,
  type CatalogProductCard,
  type CatalogProductCardPage,
  type CategoryRailItem,
  type ProductDetail,
  type ProductSearchResult,
} from '@shared/contract';
import { decodeCursor, encodeCursor } from '@shared/contract';
import { ProductSearchQueryDto } from './dtos/product-search-query.dto';
import { CATEGORY_ALIASES } from './category-aliases';

import { EventEmitter2 } from '@nestjs/event-emitter';
import { PRODUCT_CREATED_EVENT } from 'src/ai/events/product-events';
import { PRODUCT_UPDATED_EVENT } from 'src/ai/events/product-events';
import { PRODUCT_ACTIVATED_EVENT } from 'src/ai/events/product-events';
import { PRODUCT_DEACTIVATED_EVENT } from 'src/ai/events/product-events';
import { PRODUCT_DELETED_EVENT } from 'src/ai/events/product-events';

// Mock-identical page-size bounds (catalog.source.mock.ts L27-28, CAT-03).
const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 48;

// Search seam bounds. ProductSearchQueryDto enforces the same window at the
// validation boundary (@Min(1) / @Max(20)); the service re-clamps here so a
// direct caller (or a unit test) can never pass an unbounded/NaN limit to
// .limit() — the same defense-in-depth the catalog and rail seams apply.
const SEARCH_DEFAULT_LIMIT = 10;
const SEARCH_MAX_LIMIT = 20;

// Feed-rail default cap (catalog.source.mock.ts L172, CAT-04). RAIL_DEFAULT_LIMIT
// (12) <= MAX_PAGE_SIZE so the cap always binds for an arg-less rail call.
const RAIL_DEFAULT_LIMIT = 12;

// The allowlisted boolean flag columns a rail may filter on. Binding the column
// name from this fixed set (never raw input) closes the SQL-injection vector
// (T-06-07) while letting featured/trending share one query builder.
const RAIL_FLAG_COLUMNS = {
  isFeatured: 'product.isFeatured',
  isTrending: 'product.isTrending',
} as const;
type RailFlag = keyof typeof RAIL_FLAG_COLUMNS;

// The "from" price: basePrice when set, else the minimum active variant price.
// Products with neither are excluded from the listing (D-06). Column/table
// names are camelCase and therefore double-quoted in raw SQL (verified against
// the live schema: table product_variant, FK column productId).
const PRICE_EXPR =
  'COALESCE(product."basePrice", (SELECT MIN(v.price) FROM product_variant v WHERE v."productId" = product.id AND v."isActive" = true))';

// A raw row as getRawMany() returns it: card scalars (decimal columns as
// STRINGS) plus the cursor sort key. `price` comes from the addSelect of
// PRICE_EXPR; `cursor_createdAt` from the to_char addSelect (exact wall-clock
// text, microseconds, no timezone designator); the rest follow TypeORM's
// `<alias>_<column>` form.
type RawCatalogRow = {
  product_id: string;
  product_name: string;
  product_slug: string;
  price: string | number | null;
  product_primaryImageUrl: string | null;
  product_rating: string | number | null;
  product_reviewCount: number | null;
  product_isFeatured: boolean;
  product_isTrending: boolean;
  cursor_createdAt: string;
};

// A raw search row: the card scalars plus the two extra columns the search
// projection carries for the AI/RAG consumer (description + jsonb attributes).
// Decimal columns (price, rating) still arrive as STRINGS from getRawMany().
type RawSearchRow = {
  product_id: string;
  product_name: string;
  product_slug: string;
  product_description: string | null;
  price: string | number | null;
  product_primaryImageUrl: string | null;
  product_rating: string | number | null;
  product_reviewCount: number | null;
  product_isFeatured: boolean;
  product_isTrending: boolean;
  product_attributes: Record<string, unknown> | null;
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private productRepo: Repository<Product>,
    @InjectRepository(Tag) private tagRepo: Repository<Tag>,
    @InjectRepository(Category) private categoryRepo: Repository<Category>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(
    data: Partial<Product> & { tagIds?: string[]; categoryId?: string },
  ) {
    const { tagIds, categoryId, ...productData } = data;

    const product = this.productRepo.create(productData);

    // Load category if provided
    if (categoryId) {
      const category = await this.categoryRepo.findOneBy({ id: categoryId });
      if (!category) {
        throw new NotFoundException('category not found');
      }
      product.category = category;
    }

    // Load tags if provided
    if (tagIds && tagIds.length > 0) {
      product.tags = await this.tagRepo.findByIds(tagIds);
    }

    // Save product first
    const savedProduct = await this.productRepo.save(product);

    // Notify the AI service after successful persistence
    this.eventEmitter.emit(PRODUCT_CREATED_EVENT, {
      id: savedProduct.id,
      primaryImageUrl: savedProduct.primaryImageUrl ?? null,
    });

    return savedProduct;
  }

  async update(
    id: string,
    data: Partial<Product> & {
      tagIds?: string[];
      categoryId?: string;
    },
  ) {
    const { tagIds, categoryId, ...productData } = data;

    // Find existing product
    const product = await this.productRepo.findOneBy({ id });

    if (!product) {
      throw new NotFoundException('product not found');
    }

    // Update regular product fields
    const previousPrimaryImageUrl = product.primaryImageUrl ?? null;

    Object.assign(product, productData);

    // Update category only when categoryId is provided
    if (categoryId !== undefined) {
      const category = await this.categoryRepo.findOneBy({
        id: categoryId,
      });

      if (!category) {
        throw new NotFoundException('category not found');
      }

      product.category = category;
    }

    // Update tags only when tagIds is provided
    if (tagIds !== undefined) {
      product.tags =
        tagIds.length > 0 ? await this.tagRepo.findByIds(tagIds) : [];
    }

    // Persist changes
    const updatedProduct = await this.productRepo.save(product);

    const newPrimaryImageUrl = updatedProduct.primaryImageUrl ?? null;

    if (previousPrimaryImageUrl !== newPrimaryImageUrl) {
      console.log('update primaryImageUrl listener runs');
      this.eventEmitter.emit(PRODUCT_UPDATED_EVENT, {
        id: updatedProduct.id,
        primaryImageUrl: newPrimaryImageUrl,
        previousPrimaryImageUrl,
      });
    }

    return updatedProduct;
  }

  async setProductActive(id: string, isActive: boolean) {
    const product = await this.productRepo.findOneBy({ id });

    if (!product) {
      throw new NotFoundException('product not found');
    }

    // Nothing to do if the status has not changed.
    if (product.isActive === isActive) {
      return product;
    }

    product.isActive = isActive;

    const updatedProduct = await this.productRepo.save(product);

    // Notify the AI service after successful persistence.
    this.eventEmitter.emit(
      isActive ? PRODUCT_ACTIVATED_EVENT : PRODUCT_DEACTIVATED_EVENT,
      {
        id: updatedProduct.id,
        primaryImageUrl: updatedProduct.primaryImageUrl ?? null,
      },
    );

    return updatedProduct;
  }

  async remove(id: string) {
    const product = await this.productRepo.findOneBy({ id });

    if (!product) {
      throw new NotFoundException('product not found');
    }

    // Preserve the ID before deleting the database record.
    const deletedProductId = product.id;

    await this.productRepo.remove(product);

    // Emit the exact payload expected by the listener.
    this.eventEmitter.emit(PRODUCT_DELETED_EVENT, {
      id: deletedProductId,
    });

    return {
      message: 'Product deleted successfully',
      id: deletedProductId,
    };
  }
  /**
   * Keyset-paginated catalog page (CAT-01/02/03). Walks active products in
   * (createdAt DESC, id DESC) order via an opaque cursor, identical in
   * observable behavior to the Phase 2 mock. Validates the egress shape with
   * the frozen contract (CONT-01) and projects exactly the 9 card fields
   * field-by-field so no internal column leaks (CONT-02).
   */
  async findCatalogPage(args: {
    cursor?: string | null;
    limit?: number;
  }): Promise<CatalogProductCardPage> {
    // Clamp VERBATIM per the mock (catalog.source.mock.ts L130-134): floor once
    // so the slice and hasMore comparison share the same integer size; guard
    // NaN/Infinity/fractional; clamp to [1, MAX_PAGE_SIZE] (CAT-03).
    const requested = args.limit ?? DEFAULT_PAGE_SIZE;
    const size = Math.min(
      Math.max(
        Number.isFinite(requested) ? Math.floor(requested) : DEFAULT_PAGE_SIZE,
        1,
      ),
      MAX_PAGE_SIZE,
    );

    const qb = this.productRepo
      .createQueryBuilder('product')
      .select([
        'product.id',
        'product.name',
        'product.slug',
        'product.primaryImageUrl',
        'product.rating',
        'product.reviewCount',
        'product.isFeatured',
        'product.isTrending',
      ])
      // Scalar "from" price subquery — NO relation join (no N+1, Pitfall 4).
      .addSelect(PRICE_EXPR, 'price')
      // Cursor sort key rendered EXACTLY as stored: wall-clock text with full
      // microsecond precision and NO timezone designator. Building the cursor
      // from the driver's JS Date instead is lossy twice over, and both losses
      // corrupt the keyset seek (CAT-02):
      //  - Date carries only milliseconds; Postgres timestamps have
      //    microseconds, so `.032082` truncated to `.032` moves the boundary.
      //  - toISOString() relabels the value in UTC, but the column is
      //    `timestamp without time zone` — the pg driver parses it as
      //    SERVER-LOCAL time, so on a non-UTC server that round-trip shifts
      //    the cursor by the server's UTC offset (observed live: a cursor
      //    3h30m early dropped an entire createdAt tie group, serving 24+1
      //    items out of 51).
      // to_char output re-parses losslessly as a timestamp and is stable
      // across timezones, so `(createdAt, id) < (cAt, cId)` lands exactly on
      // the last kept row and the id tiebreaker does its job.
      .addSelect(
        `to_char(product."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.US')`,
        'cursor_createdAt',
      )
      .where('product.isActive = :active', { active: true })
      // Exclude price-less products (D-06).
      .andWhere(`${PRICE_EXPR} IS NOT NULL`);

    // Cursor seek: decodeCursor VALIDATES and throws InvalidCursorError on a
    // tampered/garbage cursor — let it propagate (do NOT swallow into an empty
    // page). Same-direction DESC tuple comparison, index-friendly in Postgres
    // (Pitfall 2). Bound as named params, never interpolated (Security V5).
    if (args.cursor) {
      const { createdAt, id } = decodeCursor(args.cursor);
      qb.andWhere('(product.createdAt, product.id) < (:cAt, :cId)', {
        cAt: createdAt,
        cId: id,
      });
    }

    const rows: RawCatalogRow[] = await qb
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.id', 'DESC')
      .limit(size + 1) // lookahead row decides hasMore without a count query
      .getRawMany();

    const hasMore = rows.length > size;
    const kept = rows.slice(0, size);

    const items = kept.map((row) => this.toCard(row));

    const last = kept[kept.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            // Exact wall-clock text from the to_char select — never a JS
            // Date, whose ms-truncation + UTC relabel corrupts the seek (see
            // the addSelect above).
            createdAt: last.cursor_createdAt,
            id: last.product_id,
          })
        : null;

    // Egress contract boundary (CONT-01).
    return CatalogProductCardPageSchema.parse({ items, nextCursor, hasMore });
  }

  // Bound a rail limit the SAME way the cursor seam bounds its page size
  // (catalog.source.mock.ts L176-182, CAT-04 / T-06-05): fall back to
  // RAIL_DEFAULT_LIMIT, guard NaN/Infinity/fractional, floor once, clamp to
  // [1, MAX_PAGE_SIZE]. Defends the rail routes against an unbounded `limit`.
  private boundRailLimit(limit?: number): number {
    const requested = limit ?? RAIL_DEFAULT_LIMIT;
    return Math.min(
      Math.max(
        Number.isFinite(requested) ? Math.floor(requested) : RAIL_DEFAULT_LIMIT,
        1,
      ),
      MAX_PAGE_SIZE,
    );
  }

  /**
   * Shared filtered-rail query (CAT-04). Returns ONLY active rows whose
   * allowlisted boolean `flag` column is true, in the canonical
   * (createdAt DESC, id DESC) order, capped at the bounded rail limit, projected
   * field-by-field through `toCard` (decimal STRING -> Number) so no internal
   * column leaks (T-06-06). Produces a PLAIN array — no cursor/hasMore state,
   * structurally separate from findCatalogPage.
   *
   * The flag column name is resolved from RAIL_FLAG_COLUMNS (a fixed allowlist),
   * never interpolated from caller input (T-06-07); the truth value and the
   * limit are bound/passed as a named param / clamped integer.
   */
  private async railByFlag(
    flag: RailFlag,
    limit?: number,
  ): Promise<CatalogProductCard[]> {
    const column = RAIL_FLAG_COLUMNS[flag];

    const rows: RawCatalogRow[] = await this.productRepo
      .createQueryBuilder('product')
      .select([
        'product.id',
        'product.name',
        'product.slug',
        'product.primaryImageUrl',
        'product.rating',
        'product.reviewCount',
        'product.isFeatured',
        'product.isTrending',
        'product.createdAt',
      ])
      // Same scalar "from" price subquery as findCatalogPage (no relation join).
      .addSelect(PRICE_EXPR, 'price')
      .where('product.isActive = :active', { active: true })
      // Exclude price-less products (D-06) — identical to the cursor stream.
      .andWhere(`${PRICE_EXPR} IS NOT NULL`)
      // Allowlisted flag column; truth value bound, not interpolated.
      .andWhere(
        `${column} = :${flag === 'isFeatured' ? 'f' : 't'}`,
        flag === 'isFeatured' ? { f: true } : { t: true },
      )
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.id', 'DESC')
      .limit(this.boundRailLimit(limit))
      .getRawMany();

    const items = rows.map((row) => this.toCard(row));
    // Egress contract boundary (mirrors the page parse; fail loud on drift).
    return z.array(CatalogProductCardSchema).parse(items);
  }

  /**
   * Featured rail (CAT-04): ONLY isFeatured active rows, canonical order,
   * bounded, contract-shaped. Plain array, no cursor/hasMore.
   */
  async findFeaturedProducts(
    args: { limit?: number } = {},
  ): Promise<CatalogProductCard[]> {
    return this.railByFlag('isFeatured', args.limit);
  }

  /**
   * Trending rail (CAT-04): ONLY isTrending active rows, same ordering/cap/shape.
   */
  async findTrendingProducts(
    args: { limit?: number } = {},
  ): Promise<CatalogProductCard[]> {
    return this.railByFlag('isTrending', args.limit);
  }

  /**
   * Categories rail (CAT-04): the real closure-table Category projected to the
   * lean { id, name, slug } CategoryRailItem (RESEARCH A4). NO tree/parent/
   * children/description hydration (T-06-06) — each row validated at the egress
   * boundary. Returns [] when the table is empty (the route still returns a
   * valid array). Resolves independently of any product fetch.
   */
  async findCategories(): Promise<CategoryRailItem[]> {
    const rows = await this.categoryRepo.find({
      select: { id: true, name: true, slug: true },
    });
    return rows.map((row) =>
      CategoryRailItemSchema.parse({
        id: row.id,
        name: row.name,
        slug: row.slug,
      }),
    );
  }

  /**
   * Product detail for GET /products/:slug — the seam behind the product page.
   *
   * Only ACTIVE products are addressable, and a product with no purchasable
   * price (no basePrice and no active variant) is NOT addressable either: that
   * mirrors the listing's D-06 exclusion, so a card the user can click always
   * resolves to a page instead of a dead 200.
   *
   * The relations load in the same query (no per-variant fan-out, no N+1) and
   * the payload is projected field-by-field — never spread — so no internal
   * column leaks. `price` follows the SAME "from" price rule as the listing and
   * the cart: basePrice when set, else the minimum active variant price. Decimal
   * columns (basePrice / price / compareAtPrice / rating) come back as STRINGS;
   * they are converted to Number here, BEFORE the egress contract parse.
   */
  async findProductDetail(slug: string): Promise<ProductDetail> {
    const product = await this.productRepo.findOne({
      where: { slug, isActive: true },
      relations: { variants: true, category: true },
    });

    if (!product) {
      throw new NotFoundException('product not found');
    }

    // Only active variants are selectable — the cart applies the same filter
    // when it validates a submitted variantId.
    const variants = (product.variants ?? []).filter(
      (variant) => variant.isActive,
    );

    const basePrice =
      product.basePrice == null ? null : Number(product.basePrice);
    const variantPrices = variants.map((variant) => Number(variant.price));
    const price =
      basePrice ??
      (variantPrices.length > 0 ? Math.min(...variantPrices) : null);

    // Neither basePrice nor an active variant price: not purchasable, therefore
    // not addressable (same rule the listing applies to exclude the row).
    if (price == null) {
      throw new NotFoundException('product not found');
    }

    // Egress contract boundary (CONT-01) — fail loud on drift.
    return ProductDetailSchema.parse({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price,
      primaryImageUrl: product.primaryImageUrl ?? null,
      rating: product.rating == null ? null : Number(product.rating),
      reviewCount: product.reviewCount ?? null,
      isFeatured: !!product.isFeatured,
      isTrending: !!product.isTrending,
      description: product.description ?? null,
      attributes: product.attributes ?? null,
      totalStock: Number(product.totalStock ?? 0),
      category: product.category
        ? {
            id: product.category.id,
            name: product.category.name,
            slug: product.category.slug,
          }
        : null,
      variants: variants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        options: variant.options ?? null,
        price: Number(variant.price),
        compareAtPrice:
          variant.compareAtPrice == null
            ? null
            : Number(variant.compareAtPrice),
        stock: Number(variant.stock ?? 0),
      })),
    });
  }

  // Field-by-field projection (never spread the raw row — would leak createdAt,
  // CONT-02). Decimal columns come back as STRINGS from getRawMany; convert to
  // Number for the z.number() contract fields (the decimal-as-string landmine).
  private toCard(row: RawCatalogRow): CatalogProductCard {
    return {
      id: row.product_id,
      name: row.product_name,
      slug: row.product_slug,
      price: Number(row.price),
      primaryImageUrl: row.product_primaryImageUrl ?? null,
      rating: row.product_rating == null ? null : Number(row.product_rating),
      reviewCount:
        row.product_reviewCount == null
          ? null
          : Number(row.product_reviewCount),
      isFeatured: !!row.product_isFeatured,
      isTrending: !!row.product_isTrending,
    };
  }

  /**
   * Structured catalog search (GET /products/search) — the seam behind the
   * storefront search page AND the AI `product_search` tool.
   *
   * Filters: free-text `query` (with the category-alias shortcut), `categoryId`
   * (the real Category relation), a price range evaluated over the SAME "from"
   * price the catalog listing uses, and a minimum rating. All four are optional
   * and AND together, so an empty search simply lists active, price-bearing
   * products in canonical relevance order (rating, then review count).
   *
   * Returns a plain bounded array — NOT the cursor page (the same structural
   * separation the feed rails use). Egress is projected field-by-field and
   * validated against the frozen ProductSearchItem contract: decimal columns
   * arrive from getRawMany() as STRINGS and are converted to numbers at this
   * boundary, so no internal column (or string-typed decimal) can leak.
   */
  async searchProducts(
    args: ProductSearchQueryDto,
  ): Promise<ProductSearchResult> {
    const requested = args.limit ?? SEARCH_DEFAULT_LIMIT;
    const limit = Math.min(
      Math.max(
        Number.isFinite(requested)
          ? Math.floor(requested)
          : SEARCH_DEFAULT_LIMIT,
        1,
      ),
      SEARCH_MAX_LIMIT,
    );

    const qb = this.productRepo
      .createQueryBuilder('product')
      .select([
        'product.id',
        'product.name',
        'product.slug',
        'product.description',
        'product.primaryImageUrl',
        'product.rating',
        'product.reviewCount',
        'product.isFeatured',
        'product.isTrending',
        'product.attributes',
      ])
      .addSelect(PRICE_EXPR, 'price')
      .where('product.isActive = :active', {
        active: true,
      })
      .andWhere(`${PRICE_EXPR} IS NOT NULL`);

    if (args.query?.trim()) {
      const query = args.query.trim().toLowerCase();

      const category = CATEGORY_ALIASES[query];

      if (category) {
        qb.andWhere(`product.attributes->>'category' = :category`, {
          category,
        });
      } else {
        qb.andWhere(
          `(
          product.name ILIKE :query
          OR product.description ILIKE :query
        )`,
          {
            query: `%${query}%`,
          },
        );
      }
    }

    // Category filter: the REAL Category relation (product."categoryId"), which
    // is what GET /products/categories lists. Bound as a named param — never
    // interpolated (Security V5). Kept separate from the free-text
    // attributes->>'category' alias shortcut above: that one narrows a text
    // query by product type, this one narrows by storefront taxonomy.
    if (args.categoryId) {
      qb.andWhere('product."categoryId" = :categoryId', {
        categoryId: args.categoryId,
      });
    }

    if (args.minPrice !== undefined) {
      qb.andWhere(`${PRICE_EXPR} >= :minPrice`, {
        minPrice: args.minPrice,
      });
    }

    if (args.maxPrice !== undefined) {
      qb.andWhere(`${PRICE_EXPR} <= :maxPrice`, {
        maxPrice: args.maxPrice,
      });
    }

    if (args.minRating !== undefined) {
      qb.andWhere('product.rating >= :minRating', {
        minRating: args.minRating,
      });
    }

    const rows: RawSearchRow[] = await qb
      .orderBy('product.rating', 'DESC', 'NULLS LAST')
      .addOrderBy('product.reviewCount', 'DESC', 'NULLS LAST')
      .limit(limit)
      .getRawMany();

    // Field-by-field projection (never spread the raw row) + decimal-string ->
    // Number conversion, then an egress contract parse that fails loud on drift.
    const items = rows.map((row) => ({
      id: row.product_id,
      name: row.product_name,
      slug: row.product_slug,
      description: row.product_description ?? null,
      primaryImageUrl: row.product_primaryImageUrl ?? null,
      rating: row.product_rating == null ? null : Number(row.product_rating),
      reviewCount:
        row.product_reviewCount == null
          ? null
          : Number(row.product_reviewCount),
      isFeatured: !!row.product_isFeatured,
      isTrending: !!row.product_isTrending,
      attributes: row.product_attributes ?? null,
      // PRICE_EXPR IS NOT NULL is part of the WHERE clause above, so a price
      // always exists here (D-06) — same guarantee findCatalogPage relies on.
      price: Number(row.price),
    }));

    return ProductSearchResultSchema.parse(items);
  }

  async findVisualSearchProducts(
    rankedProductIds: string[],
  ): Promise<CatalogProductCard[]> {
    if (rankedProductIds.length === 0) {
      return [];
    }

    // Remove duplicate IDs while preserving the AI's ranking order.
    const uniqueIds = [...new Set(rankedProductIds)];

    const rows: RawCatalogRow[] = await this.productRepo
      .createQueryBuilder('product')
      .select([
        'product.id',
        'product.name',
        'product.slug',
        'product.primaryImageUrl',
        'product.rating',
        'product.reviewCount',
        'product.isFeatured',
        'product.isTrending',
        'product.createdAt',
      ])
      .addSelect(PRICE_EXPR, 'price')
      .addSelect(
        `to_char(product."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.US')`,
        'cursor_createdAt',
      )
      .where('product.id IN (:...ids)', { ids: uniqueIds })
      .andWhere('product.isActive = :active', { active: true })
      .andWhere(`${PRICE_EXPR} IS NOT NULL`)
      .getRawMany();

    // SQL IN does not preserve input order, so restore the AI ranking.
    const rowsById = new Map(rows.map((row) => [row.product_id, row]));

    const items = uniqueIds
      .map((id) => rowsById.get(id))
      .filter((row): row is RawCatalogRow => row !== undefined)
      .map((row) => this.toCard(row));

    return z.array(CatalogProductCardSchema).parse(items);
  }

  async findVisualIndexCatalog(): Promise<
    Array<{ id: string; primaryImageUrl: string }>
  > {
    return this.productRepo
      .createQueryBuilder('product')
      .select('product.id', 'id')
      .addSelect('product.primaryImageUrl', 'primaryImageUrl')
      .where('product.isActive = :active', { active: true })
      .andWhere('product.primaryImageUrl IS NOT NULL')
      .andWhere(`TRIM(product."primaryImageUrl") <> ''`)
      .orderBy('product.id', 'ASC')
      .getRawMany();
  }

  async findKnowledgeDocuments() {
    const products = await this.productRepo.find({
      where: {
        isActive: true,
      },
      relations: {
        category: true,
      },
    });

    return products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      attributes: product.attributes,
    }));
  }
}
