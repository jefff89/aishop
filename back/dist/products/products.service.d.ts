import { Product } from './product.entity';
import { Tag } from "../tags/tags.entity";
import { Category } from "../categories/categories.entity";
import { Repository } from 'typeorm';
import { type CatalogProductCard, type CatalogProductCardPage, type CategoryRailItem, type ProductDetail, type ProductSearchResult } from '@shared/contract';
import { ProductSearchQueryDto } from './dtos/product-search-query.dto';
export declare class ProductsService {
    private productRepo;
    private tagRepo;
    private categoryRepo;
    constructor(productRepo: Repository<Product>, tagRepo: Repository<Tag>, categoryRepo: Repository<Category>);
    create(data: Partial<Product> & {
        tagIds?: string[];
        categoryId?: string;
    }): Promise<Product>;
    findCatalogPage(args: {
        cursor?: string | null;
        limit?: number;
    }): Promise<CatalogProductCardPage>;
    private boundRailLimit;
    private railByFlag;
    findFeaturedProducts(args?: {
        limit?: number;
    }): Promise<CatalogProductCard[]>;
    findTrendingProducts(args?: {
        limit?: number;
    }): Promise<CatalogProductCard[]>;
    findCategories(): Promise<CategoryRailItem[]>;
    findProductDetail(slug: string): Promise<ProductDetail>;
    private toCard;
    private toIso;
    searchProducts(args: ProductSearchQueryDto): Promise<ProductSearchResult>;
    findKnowledgeDocuments(): Promise<{
        id: string;
        name: string;
        description: string;
        attributes: Record<string, any>;
    }[]>;
}
