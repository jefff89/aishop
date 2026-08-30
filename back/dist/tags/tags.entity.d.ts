import { Product } from "../products/product.entity";
import { Category } from "../categories/categories.entity";
export declare class Tag {
    id: string;
    name: string;
    products: Product[];
    categories: Category[];
}
