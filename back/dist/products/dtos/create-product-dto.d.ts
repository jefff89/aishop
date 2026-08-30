export declare class CreateProductDto {
    name: string;
    slug: string;
    description?: string;
    basePrice?: number;
    isActive?: boolean;
    attributes?: Record<string, any>;
    categoryId: string;
    tagIds?: string[];
}
