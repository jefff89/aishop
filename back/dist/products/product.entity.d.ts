import type { ProductVariant } from '../product_variants/product-variant.entity';
import type { Category } from '../categories/categories.entity';
import type { Tag } from "../tags/tags.entity";
export declare class Product {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    totalStock: number;
    isActive: boolean;
    primaryImageUrl: string | null;
    isFeatured: boolean;
    isTrending: boolean;
    rating: number | null;
    reviewCount: number | null;
    attributes: Record<string, any>;
    category: Category;
    variants: ProductVariant[];
    tags: Tag[];
    createdAt: Date;
    updatedAt: Date;
}
