import { Product } from "../products/product.entity";
import { Tag } from "../tags/tags.entity";
export declare class Category {
    id: string;
    name: string;
    slug: string;
    description: string;
    children: Category[];
    parent: Category;
    products: Product[];
    tags: Tag[];
}
