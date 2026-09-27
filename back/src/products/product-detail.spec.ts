import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ProductDetailSchema } from '@shared/contract';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { Product } from './product.entity';
import { Tag } from 'src/tags/tags.entity';
import { Category } from 'src/categories/categories.entity';

/**
 * Product-detail spec for GET /products/:slug — the seam behind the product
 * page (the page a shopper reaches by clicking a catalog card).
 *
 * Mirrors the proven style of catalog-pagination.spec.ts /
 * product-search.spec.ts: the injected Product repository is faked so the test
 * drives the REAL service projection, with decimal columns delivered as STRINGS
 * (the TypeORM decimal landmine).
 *
 * What is pinned here:
 *  - only ACTIVE products are addressable (`where` carries isActive: true)
 *  - relations load in a single find (variants + category) — no N+1
 *  - the "from" price rule: basePrice first, else the minimum ACTIVE variant
 *    price, matching the catalog listing and the cart
 *  - an unknown / inactive / price-less slug is a 404, never a malformed 200
 *  - the egress shape validates against the frozen ProductDetail contract, with
 *    decimal strings turned into numbers and no internal column leaking
 */

// A variant row as TypeORM returns it: decimal columns as STRINGS. The extra
// internal columns exist to prove the projection does not spread the entity.
type FakeVariant = {
  id: string;
  sku: string;
  options: Record<string, unknown> | null;
  price: string | number;
  compareAtPrice: string | number | null;
  stock: number;
  isActive: boolean;
  reservedStock?: number;
  imageIds?: string[];
};

type FakeCategory = {
  id: string;
  name: string;
  slug: string;
  description?: string;
};

type FakeProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: string | number | null;
  totalStock: number;
  isActive: boolean;
  primaryImageUrl: string | null;
  isFeatured: boolean;
  isTrending: boolean;
  rating: string | number | null;
  reviewCount: number | null;
  attributes: Record<string, unknown> | null;
  category?: FakeCategory | null;
  variants?: FakeVariant[];
  // Internal column the projection must NOT leak.
  createdAt?: string;
};

function makeProduct(overrides: Partial<FakeProduct> = {}): FakeProduct {
  return {
    id: 'prod-1',
    name: 'Rustic Steel Lamp',
    slug: 'rustic-steel-lamp-0001',
    description: 'A handcrafted steel lamp.',
    basePrice: '130.00',
    totalStock: 7,
    isActive: true,
    primaryImageUrl: 'https://img/1.jpg',
    isFeatured: true,
    isTrending: false,
    rating: '4.50',
    reviewCount: 12,
    attributes: { brand: 'Rustic', weight_grams: 380 },
    category: {
      id: 'cat-1',
      name: 'Home & Kitchen',
      slug: 'home-kitchen',
      description: 'internal column',
    },
    variants: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeVariant(overrides: Partial<FakeVariant> = {}): FakeVariant {
  return {
    id: 'var-1',
    sku: 'RSL-0001-M',
    options: { size: 'M', color: 'Steel' },
    price: '120.00',
    compareAtPrice: '150.00',
    stock: 5,
    isActive: true,
    reservedStock: 2,
    imageIds: ['img-9'],
    ...overrides,
  };
}

type FindOneOptionsSeen = {
  where?: Record<string, unknown>;
  relations?: unknown;
};

// Fake product repository: findOne honors the `where` clause (so the isActive
// filter is genuinely exercised) and records every call it receives.
function makeFakeProductRepo(products: FakeProduct[]) {
  const calls: FindOneOptionsSeen[] = [];

  const repo = {
    findOne: (options: FindOneOptionsSeen = {}) => {
      calls.push(options);
      const where = options.where ?? {};
      const found =
        products.find((product) =>
          Object.entries(where).every(
            ([key, value]) =>
              (product as Record<string, unknown>)[key] === value,
          ),
        ) ?? null;
      return Promise.resolve(found);
    },
  };

  return { repo: repo as unknown as Partial<Repository<Product>>, calls };
}

async function buildService(products: FakeProduct[]) {
  const { repo, calls } = makeFakeProductRepo(products);
  const moduleRef = await Test.createTestingModule({
    providers: [
      ProductsService,
      { provide: getRepositoryToken(Product), useValue: repo },
      { provide: getRepositoryToken(Tag), useValue: {} },
      { provide: getRepositoryToken(Category), useValue: {} },
    ],
  }).compile();

  return { service: moduleRef.get(ProductsService), calls };
}

describe('ProductsService.findProductDetail', () => {
  it('projects the detail, converts decimal strings, and leaks no internal column', async () => {
    const { service, calls } = await buildService([
      makeProduct({
        variants: [
          makeVariant(),
          makeVariant({
            id: 'var-2',
            sku: 'RSL-0001-S',
            price: '90.00',
            isActive: false,
          }),
        ],
      }),
    ]);

    const detail = await service.findProductDetail('rustic-steel-lamp-0001');

    // Decimal strings -> numbers at the boundary (price, rating, variant money).
    expect(detail.price).toBe(130);
    expect(typeof detail.price).toBe('number');
    expect(detail.rating).toBe(4.5);
    expect(detail.reviewCount).toBe(12);

    // Egress shape is the frozen contract, field for field.
    expect(ProductDetailSchema.safeParse(detail).success).toBe(true);
    expect(Object.keys(detail).sort()).toEqual(
      [
        'attributes',
        'category',
        'description',
        'id',
        'isFeatured',
        'isTrending',
        'name',
        'price',
        'primaryImageUrl',
        'rating',
        'reviewCount',
        'slug',
        'totalStock',
        'variants',
      ].sort(),
    );
    expect(detail).not.toHaveProperty('createdAt');
    expect(detail).not.toHaveProperty('basePrice');

    // Category is the lean { id, name, slug } — never the entity.
    expect(detail.category).toEqual({
      id: 'cat-1',
      name: 'Home & Kitchen',
      slug: 'home-kitchen',
    });

    // Only ACTIVE variants are selectable, and each carries only public columns.
    expect(detail.variants).toHaveLength(1);
    expect(detail.variants[0]).toEqual({
      id: 'var-1',
      sku: 'RSL-0001-M',
      options: { size: 'M', color: 'Steel' },
      price: 120,
      compareAtPrice: 150,
      stock: 5,
    });

    // One query, with the relation load requested up front (no N+1 fan-out).
    expect(calls).toHaveLength(1);
    expect(calls[0]?.where).toEqual({
      slug: 'rustic-steel-lamp-0001',
      isActive: true,
    });
    expect(calls[0]?.relations).toEqual({ variants: true, category: true });
  });

  it('falls back to the minimum ACTIVE variant price when basePrice is null', async () => {
    const { service } = await buildService([
      makeProduct({
        basePrice: null,
        variants: [
          makeVariant({ id: 'var-a', price: '30.00' }),
          makeVariant({ id: 'var-b', price: '7.50' }),
          makeVariant({ id: 'var-c', price: '12.00', isActive: false }),
        ],
      }),
    ]);

    const detail = await service.findProductDetail('rustic-steel-lamp-0001');

    // 7.50 wins: the inactive 12.00 variant is excluded from the "from" price.
    expect(detail.price).toBe(7.5);
  });

  it('404s when the product has neither basePrice nor an active variant price', async () => {
    const { service } = await buildService([
      makeProduct({
        basePrice: null,
        variants: [makeVariant({ price: '9.99', isActive: false })],
      }),
    ]);

    await expect(
      service.findProductDetail('rustic-steel-lamp-0001'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s for an unknown slug', async () => {
    const { service } = await buildService([makeProduct()]);

    await expect(service.findProductDetail('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('404s for an inactive product (isActive is part of the lookup)', async () => {
    const { service, calls } = await buildService([
      makeProduct({ isActive: false }),
    ]);

    await expect(
      service.findProductDetail('rustic-steel-lamp-0001'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls[0]?.where).toEqual({
      slug: 'rustic-steel-lamp-0001',
      isActive: true,
    });
  });
});

describe('ProductsController.detail', () => {
  it('delegates GET /products/:slug to the service', async () => {
    const findProductDetail = jest.fn().mockResolvedValue({ slug: 'a-lamp' });
    const controller = new ProductsController({
      findProductDetail,
    } as unknown as ProductsService);

    await expect(controller.detail('a-lamp')).resolves.toEqual({
      slug: 'a-lamp',
    });
    expect(findProductDetail).toHaveBeenCalledWith('a-lamp');
  });
});
