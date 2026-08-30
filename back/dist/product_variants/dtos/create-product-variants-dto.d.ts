export declare class CreateProductVariantDto {
    sku: string;
    options?: Record<string, any>;
    price: number;
    compareAtPrice?: number;
    stock?: number;
    isActive?: boolean;
    productId: string;
    imageIds?: string[];
}
