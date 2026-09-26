import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductSearchResultSchema } from '@shared/contract';
import { ProductsService } from './products.service';
import { Product } from './product.entity';
import { Tag } from 'src/tags/tags.entity';
import { Category } from 'src/categories/categories.entity';

/**
 * Product-search spec for GET /products/search (the seam behind the storefront
 * search page and the AI `product_search` tool).
 *
 * Mirrors the proven style of feed-rails.spec.ts / catalog-pagination.spec.ts:
 * the injected Product repository's createQueryBuilder is faked to interpret the
 * exact builder calls searchProducts makes (.where active, .andWhere filters
 * bound as NAMED params, .orderBy, .limit, .getRawMany) against a deterministic
 * in-memory fixture — so the test drives the REAL search logic, not a stub.
 *
 * What is pinned here:
 *  - every filter (text, categoryId, price range, minRating) is actually applied
 *  - the egress shape validates against the frozen ProductSearchItem contract,
 *    with decimal columns delivered as STRINGS (the TypeORM landmine) converted
 *    to numbers at the boundary
 *  - the limit window: default 10, clamped to 20
 *  - a plain bounded array — no cursor/hasMore wrapper
 */

// A raw DB row as getRawMany() would return it (decimal columns as STRINGS),
// plus the fixture-only `categoryId` the fake builder needs to honor the
// category clause (the service filters on it in WHERE, never selects it).
type RawRow = {
  product_id: string;
  product_name: string;
  product_slug: string;
  product_description: string | null;
  price: string;
  product_primaryImageUrl: string | null;
  product_rating: string | null;
  product_reviewCount: number | null;
  product_isFeatured: boolean;
  product_isTrending: boolean;
  product_attributes: Record<string, unknown> | null;
  categoryId: string;
};

const CATEGORY_IDS = ['cat-01', 'cat-02', 'cat-03'] as const;

// 40 rows: names alternate Widget/Gadget, every 4th has no rating, descriptions
// are null on odd rows — enough variety to exercise each filter independently.
function buildFixture(): RawRow[] {
  const rows: RawRow[] = [];
  for (let i = 0; i < 40; i++) {
    rows.push({
      product_id: `id-${String(i).padStart(3, '0')}`,
      product_name: i % 3 === 0 ? `Widget ${i}` : `Gadget ${i}`,
      product_slug: `product-${i}`,
      product_description: i % 2 === 0 ? `Fine gear number ${i}` : null,
      price: (10 + i * 5).toFixed(2),
      product_primaryImageUrl: i % 5 === 0 ? null : `https://img/${i}.jpg`,
      product_rating: i % 4 === 0 ? null : (1 + (i % 5)).toFixed(2),
      product_reviewCount: i % 3 === 0 ? null : i * 7,
      product_isFeatured: i % 2 === 0,
      product_isTrending: i % 3 === 0,
      product_attributes: i % 2 === 0 ? { weight: i } : null,
      categoryId: CATEGORY_IDS[i % CATEGORY_IDS.length],
    });
  }
  return rows;
}

// Canonical search order: rating DESC NULLS LAST, then reviewCount DESC NULLS
// LAST — exactly the ORDER BY searchProducts issues.
function relevanceCompare(a: RawRow, b: RawRow): number {
  const ra = a.product_rating == null ? null : Number(a.product_rating);
  const rb = b.product_rating == null ? null : Number(b.product_rating);
  if (ra !== rb) {
    if (ra === null) return 1;
    if (rb === null) return -1;
    return rb - ra;
  }
  const ca = a.product_reviewCount ?? -1;
  const cb = b.product_reviewCount ?? -1;
  return cb - ca;
}

// Minimal structural view of the builder the service drives. Typed (instead of
// `any`) so the fake doesn't leak unsafe-any lint errors into the spec, while
// still accepting every call shape searchProducts makes.
type FakeQueryBuilder = {
  select: (...args: unknown[]) => FakeQueryBuilder;
  addSelect: (...args: unknown[]) => FakeQueryBuilder;
  where: (...args: unknown[]) => FakeQueryBuilder;
  andWhere: (
    clause: string,
    params?: Record<string, unknown>,
  ) => FakeQueryBuilder;
  orderBy: (...args: unknown[]) => FakeQueryBuilder;
  addOrderBy: (...args: unknown[]) => FakeQueryBuilder;
  limit: (n: number) => FakeQueryBuilder;
  getRawMany: () => Promise<RawRow[]>;
};

// Fake product repo. createQueryBuilder records every NAMED parameter the
// search filters bind, then resolves getRawMany() with the correctly filtered,
// relevance-ordered, limited slice.
function makeFakeProductRepo(fixture: RawRow[]): Partial<Repository<Product>> {
  function createQueryBuilder(): FakeQueryBuilder {
    let textQuery: string | null = null;
    let categoryAlias: string | null = null;
    let categoryId: string | null = null;
    let minPrice: number | null = null;
    let maxPrice: number | null = null;
    let minRating: number | null = null;
    let limit = Number.POSITIVE_INFINITY;

    const qb: FakeQueryBuilder = {
      select: () => qb,
      addSelect: () => qb,
      // The base isActive clause — the fixture is all-active, so a no-op.
      where: () => qb,
      andWhere: (_clause: string, params?: Record<string, unknown>) => {
        if (!params) return qb;
        // `query` is bound as `%term%` (ILIKE) — lowercase, strip the wildcards.
        if ('query' in params) {
          textQuery = String(params.query).replace(/%/g, '').toLowerCase();
        }
        if ('category' in params) categoryAlias = String(params.category);
        if ('categoryId' in params) categoryId = String(params.categoryId);
        if ('minPrice' in params) minPrice = Number(params.minPrice);
        if ('maxPrice' in params) maxPrice = Number(params.maxPrice);
        if ('minRating' in params) minRating = Number(params.minRating);
        return qb;
      },
      orderBy: () => qb,
      addOrderBy: () => qb,
      limit: (n: number) => {
        limit = n;
        return qb;
      },
      getRawMany: () => {
        let pool = fixture;

        if (textQuery !== null) {
          const needle = textQuery;
          pool = pool.filter((r) =>
            `${r.product_name} ${r.product_description ?? ''}`
              .toLowerCase()
              .includes(needle),
          );
        }
        if (categoryAlias !== null) {
          const alias = categoryAlias;
          pool = pool.filter(
            (r) =>
              (r.product_attributes as { category?: string } | null)
                ?.category === alias,
          );
        }
        if (categoryId !== null) {
          const id = categoryId;
          pool = pool.filter((r) => r.categoryId === id);
        }
        if (minPrice !== null) {
          const floor = minPrice;
          pool = pool.filter((r) => Number(r.price) >= floor);
        }
        if (maxPrice !== null) {
          const ceiling = maxPrice;
          pool = pool.filter((r) => Number(r.price) <= ceiling);
        }
        if (minRating !== null) {
          const floor = minRating;
          pool = pool.filter(
            (r) =>
              r.product_rating != null && Number(r.product_rating) >= floor,
          );
        }

        return Promise.resolve(
          [...pool].sort(relevanceCompare).slice(0, limit),
        );
      },
    };
    return qb;
  }

  return {
    createQueryBuilder:
      createQueryBuilder as unknown as Repository<Product>['createQueryBuilder'],
  };
}

async function buildService(fixture: RawRow[]): Promise<ProductsService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ProductsService,
      {
        provide: getRepositoryToken(Product),
        useValue: makeFakeProductRepo(fixture),
      },
      { provide: getRepositoryToken(Tag), useValue: {} },
      {
        provide: getRepositoryToken(Category),
        useValue: { find: () => Promise.resolve([]) },
      },
    ],
  }).compile();
  return moduleRef.get(ProductsService);
}

// The frozen search-item key set: the 9 card fields + description/attributes.
const SEARCH_ITEM_KEYS = [
  'id',
  'name',
  'slug',
  'price',
  'primaryImageUrl',
  'rating',
  'reviewCount',
  'isFeatured',
  'isTrending',
  'description',
  'attributes',
].sort();

describe('ProductsService.searchProducts', () => {
  const fixture = buildFixture();

  describe('egress contract', () => {
    it('returns contract-valid items with exactly the allowed keys', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({ limit: 20 });

      expect(items.length).toBeGreaterThan(0);
      expect(() => ProductSearchResultSchema.parse(items)).not.toThrow();
      for (const item of items) {
        expect(Object.keys(item).sort()).toEqual(SEARCH_ITEM_KEYS);
        // No internal columns leak.
        expect(item).not.toHaveProperty('createdAt');
        expect(item).not.toHaveProperty('basePrice');
        expect(item).not.toHaveProperty('categoryId');
        expect(item).not.toHaveProperty('totalStock');
      }
    });

    it('converts decimal STRINGS to numbers for price and rating', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({ limit: 20 });

      for (const item of items) {
        expect(typeof item.price).toBe('number');
        expect(item.rating === null || typeof item.rating === 'number').toBe(
          true,
        );
        expect(
          item.reviewCount === null || typeof item.reviewCount === 'number',
        ).toBe(true);
        expect(
          item.description === null || typeof item.description === 'string',
        ).toBe(true);
        expect(
          item.attributes === null || typeof item.attributes === 'object',
        ).toBe(true);
      }
    });

    it('returns a plain array with NO cursor/hasMore wrapper', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({ limit: 5 });

      expect(Array.isArray(items)).toBe(true);
      expect(items).toHaveLength(5);
      expect(items).not.toHaveProperty('items');
      expect(items).not.toHaveProperty('nextCursor');
      expect(items).not.toHaveProperty('hasMore');
    });
  });

  describe('filters', () => {
    it('applies the categoryId filter (the Category relation)', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({
        categoryId: 'cat-02',
        limit: 20,
      });

      const expected = fixture
        .filter((r) => r.categoryId === 'cat-02')
        .map((r) => r.product_id)
        .sort();
      expect(items.map((i) => i.id).sort()).toEqual(expected);
      expect(items.length).toBeGreaterThan(0);
      expect(items.length).toBeLessThan(fixture.length);
    });

    it('ANDs the category filter with the other filters', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({
        categoryId: 'cat-01',
        minPrice: 100,
        limit: 20,
      });

      const expected = fixture
        .filter((r) => r.categoryId === 'cat-01' && Number(r.price) >= 100)
        .map((r) => r.product_id)
        .sort();
      expect(items.map((i) => i.id).sort()).toEqual(expected);
    });

    it('applies the price range over the resolved "from" price', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({
        minPrice: 50,
        maxPrice: 150,
        limit: 20,
      });

      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.price).toBeGreaterThanOrEqual(50);
        expect(item.price).toBeLessThanOrEqual(150);
      }
    });

    it('applies minRating and never returns unrated products', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({ minRating: 4, limit: 20 });

      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.rating).not.toBeNull();
        expect(item.rating as number).toBeGreaterThanOrEqual(4);
      }
    });

    it('matches free-text queries against name and description', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({
        query: 'widget',
        limit: 20,
      });

      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        const haystack = `${item.name} ${item.description ?? ''}`.toLowerCase();
        expect(haystack).toContain('widget');
      }
    });

    it('returns results (not an empty set) when no filter is supplied', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({});

      // Default limit applies even with no filters — never the whole fixture.
      expect(items).toHaveLength(10);
    });
  });

  describe('limit window', () => {
    it('defaults to 10 results', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({});
      expect(items).toHaveLength(10);
    });

    it('honors an explicit limit within the window', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({ limit: 3 });
      expect(items).toHaveLength(3);
    });

    it('clamps an over-max limit to 20', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({ limit: 500 });
      expect(items).toHaveLength(20);
    });

    it('falls back to the default for a non-finite limit', async () => {
      const service = await buildService(fixture);
      const items = await service.searchProducts({
        limit: Number.NaN,
      });
      expect(items).toHaveLength(10);
    });
  });
});
