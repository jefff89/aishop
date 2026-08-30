import { ProductVariantsService } from './product_variants.service';
import { CreateProductVariantDto } from "./dtos/create-product-variants-dto";
export declare class ProductVariantsController {
    private productVariantsService;
    constructor(productVariantsService: ProductVariantsService);
    createProductVariant(body: CreateProductVariantDto): Promise<void>;
}
