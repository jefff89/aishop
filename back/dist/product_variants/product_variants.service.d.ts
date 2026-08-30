import { Repository } from 'typeorm';
import { ProductVariant } from "./product-variant.entity";
export declare class ProductVariantsService {
    private productVariantRepo;
    constructor(productVariantRepo: Repository<ProductVariant>);
    create(data: Partial<ProductVariant>): Promise<ProductVariant>;
}
