import { ProductsService } from './products.service';
import { CreateProductDto } from './dtos/create-product-dto';
import { CatalogQueryDto } from './dtos/catalog-query.dto';
import { ProductSearchQueryDto } from './dtos/product-search-query.dto';
export declare class ProductsController {
    private productsService;
    constructor(productsService: ProductsService);
    list(query: CatalogQueryDto): Promise<import("@shared/contract").CatalogProductCardPage>;
    featured(limit?: string): Promise<{
        id: string;
        name: string;
        slug: string;
        price: number;
        primaryImageUrl: string | null;
        rating: number | null;
        reviewCount: number | null;
        isFeatured: boolean;
        isTrending: boolean;
    }[]>;
    trending(limit?: string): Promise<{
        id: string;
        name: string;
        slug: string;
        price: number;
        primaryImageUrl: string | null;
        rating: number | null;
        reviewCount: number | null;
        isFeatured: boolean;
        isTrending: boolean;
    }[]>;
    categories(): Promise<{
        id: string;
        name: string;
        slug: string;
    }[]>;
    createProduct(body: CreateProductDto): Promise<void>;
    search(query: ProductSearchQueryDto): Promise<{
        id: string;
        name: string;
        slug: string;
        price: number;
        primaryImageUrl: string | null;
        rating: number | null;
        reviewCount: number | null;
        isFeatured: boolean;
        isTrending: boolean;
        description: string | null;
        attributes: Record<string, unknown> | null;
    }[]>;
    knowledge(): Promise<{
        id: string;
        name: string;
        description: string;
        attributes: Record<string, any>;
    }[]>;
}
