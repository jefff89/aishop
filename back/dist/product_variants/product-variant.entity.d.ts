import { Product } from "../products/product.entity";
export declare class ProductVariant {
    id: string;
    sku: string;
    options: Record<string, any>;
    price: number;
    compareAtPrice: number;
    stock: number;
    reservedStock: number;
    isActive: boolean;
    product: Product;
    imageIds: string[];
}
