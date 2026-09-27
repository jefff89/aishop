"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const product_entity_1 = require("./product.entity");
const tags_entity_1 = require("../tags/tags.entity");
const categories_entity_1 = require("../categories/categories.entity");
const typeorm_2 = require("typeorm");
const zod_1 = require("zod");
const contract_1 = require("@shared/contract");
const contract_2 = require("@shared/contract");
const category_aliases_1 = require("./category-aliases");
const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 48;
const SEARCH_DEFAULT_LIMIT = 10;
const SEARCH_MAX_LIMIT = 20;
const RAIL_DEFAULT_LIMIT = 12;
const RAIL_FLAG_COLUMNS = {
    isFeatured: 'product.isFeatured',
    isTrending: 'product.isTrending',
};
const PRICE_EXPR = 'COALESCE(product."basePrice", (SELECT MIN(v.price) FROM product_variant v WHERE v."productId" = product.id AND v."isActive" = true))';
let ProductsService = class ProductsService {
    productRepo;
    tagRepo;
    categoryRepo;
    constructor(productRepo, tagRepo, categoryRepo) {
        this.productRepo = productRepo;
        this.tagRepo = tagRepo;
        this.categoryRepo = categoryRepo;
    }
    async create(data) {
        const { tagIds, categoryId, ...productData } = data;
        const product = this.productRepo.create(productData);
        if (categoryId) {
            const category = await this.categoryRepo.findOneBy({ id: categoryId });
            if (!category) {
                throw new common_1.NotFoundException('category not found');
            }
            product.category = category;
        }
        if (tagIds && tagIds.length > 0) {
            product.tags = await this.tagRepo.findByIds(tagIds);
        }
        return this.productRepo.save(product);
    }
    async findCatalogPage(args) {
        const requested = args.limit ?? DEFAULT_PAGE_SIZE;
        const size = Math.min(Math.max(Number.isFinite(requested) ? Math.floor(requested) : DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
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
            'product.createdAt',
        ])
            .addSelect(PRICE_EXPR, 'price')
            .where('product.isActive = :active', { active: true })
            .andWhere(`${PRICE_EXPR} IS NOT NULL`);
        if (args.cursor) {
            const { createdAt, id } = (0, contract_2.decodeCursor)(args.cursor);
            qb.andWhere('(product.createdAt, product.id) < (:cAt, :cId)', {
                cAt: createdAt,
                cId: id,
            });
        }
        const rows = await qb
            .orderBy('product.createdAt', 'DESC')
            .addOrderBy('product.id', 'DESC')
            .limit(size + 1)
            .getRawMany();
        const hasMore = rows.length > size;
        const kept = rows.slice(0, size);
        const items = kept.map((row) => this.toCard(row));
        const last = kept[kept.length - 1];
        const nextCursor = hasMore && last
            ? (0, contract_2.encodeCursor)({
                createdAt: this.toIso(last.product_createdAt),
                id: last.product_id,
            })
            : null;
        return contract_1.CatalogProductCardPageSchema.parse({ items, nextCursor, hasMore });
    }
    boundRailLimit(limit) {
        const requested = limit ?? RAIL_DEFAULT_LIMIT;
        return Math.min(Math.max(Number.isFinite(requested) ? Math.floor(requested) : RAIL_DEFAULT_LIMIT, 1), MAX_PAGE_SIZE);
    }
    async railByFlag(flag, limit) {
        const column = RAIL_FLAG_COLUMNS[flag];
        const rows = await this.productRepo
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
            .where('product.isActive = :active', { active: true })
            .andWhere(`${PRICE_EXPR} IS NOT NULL`)
            .andWhere(`${column} = :${flag === 'isFeatured' ? 'f' : 't'}`, flag === 'isFeatured' ? { f: true } : { t: true })
            .orderBy('product.createdAt', 'DESC')
            .addOrderBy('product.id', 'DESC')
            .limit(this.boundRailLimit(limit))
            .getRawMany();
        const items = rows.map((row) => this.toCard(row));
        return zod_1.z.array(contract_1.CatalogProductCardSchema).parse(items);
    }
    async findFeaturedProducts(args = {}) {
        return this.railByFlag('isFeatured', args.limit);
    }
    async findTrendingProducts(args = {}) {
        return this.railByFlag('isTrending', args.limit);
    }
    async findCategories() {
        const rows = await this.categoryRepo.find({
            select: { id: true, name: true, slug: true },
        });
        return rows.map((row) => contract_1.CategoryRailItemSchema.parse({
            id: row.id,
            name: row.name,
            slug: row.slug,
        }));
    }
    async findProductDetail(slug) {
        const product = await this.productRepo.findOne({
            where: { slug, isActive: true },
            relations: { variants: true, category: true },
        });
        if (!product) {
            throw new common_1.NotFoundException('product not found');
        }
        const variants = (product.variants ?? []).filter((variant) => variant.isActive);
        const basePrice = product.basePrice == null ? null : Number(product.basePrice);
        const variantPrices = variants.map((variant) => Number(variant.price));
        const price = basePrice ??
            (variantPrices.length > 0 ? Math.min(...variantPrices) : null);
        if (price == null) {
            throw new common_1.NotFoundException('product not found');
        }
        return contract_1.ProductDetailSchema.parse({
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
                compareAtPrice: variant.compareAtPrice == null
                    ? null
                    : Number(variant.compareAtPrice),
                stock: Number(variant.stock ?? 0),
            })),
        });
    }
    toCard(row) {
        return {
            id: row.product_id,
            name: row.product_name,
            slug: row.product_slug,
            price: Number(row.price),
            primaryImageUrl: row.product_primaryImageUrl ?? null,
            rating: row.product_rating == null ? null : Number(row.product_rating),
            reviewCount: row.product_reviewCount == null
                ? null
                : Number(row.product_reviewCount),
            isFeatured: !!row.product_isFeatured,
            isTrending: !!row.product_isTrending,
        };
    }
    toIso(value) {
        return value instanceof Date ? value.toISOString() : value;
    }
    async searchProducts(args) {
        const requested = args.limit ?? SEARCH_DEFAULT_LIMIT;
        const limit = Math.min(Math.max(Number.isFinite(requested)
            ? Math.floor(requested)
            : SEARCH_DEFAULT_LIMIT, 1), SEARCH_MAX_LIMIT);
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
            const category = category_aliases_1.CATEGORY_ALIASES[query];
            if (category) {
                qb.andWhere(`product.attributes->>'category' = :category`, {
                    category,
                });
            }
            else {
                qb.andWhere(`(
          product.name ILIKE :query
          OR product.description ILIKE :query
        )`, {
                    query: `%${query}%`,
                });
            }
        }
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
        const rows = await qb
            .orderBy('product.rating', 'DESC', 'NULLS LAST')
            .addOrderBy('product.reviewCount', 'DESC', 'NULLS LAST')
            .limit(limit)
            .getRawMany();
        const items = rows.map((row) => ({
            id: row.product_id,
            name: row.product_name,
            slug: row.product_slug,
            description: row.product_description ?? null,
            primaryImageUrl: row.product_primaryImageUrl ?? null,
            rating: row.product_rating == null ? null : Number(row.product_rating),
            reviewCount: row.product_reviewCount == null
                ? null
                : Number(row.product_reviewCount),
            isFeatured: !!row.product_isFeatured,
            isTrending: !!row.product_isTrending,
            attributes: row.product_attributes ?? null,
            price: Number(row.price),
        }));
        return contract_1.ProductSearchResultSchema.parse(items);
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
};
exports.ProductsService = ProductsService;
exports.ProductsService = ProductsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(product_entity_1.Product)),
    __param(1, (0, typeorm_1.InjectRepository)(tags_entity_1.Tag)),
    __param(2, (0, typeorm_1.InjectRepository)(categories_entity_1.Category)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], ProductsService);
//# sourceMappingURL=products.service.js.map