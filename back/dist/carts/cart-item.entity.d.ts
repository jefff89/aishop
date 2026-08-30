import { Cart } from './carts.entity';
import type { Product } from "../products/product.entity";
import type { ProductVariant } from "../product_variants/product-variant.entity";
export declare class CartItem {
    id: string;
    cartId: string;
    cart: Cart;
    productId: string;
    product?: Product;
    variantId: string | null;
    variant?: ProductVariant | null;
    quantity: number;
    unitPrice: number;
    discountPrice: number | null;
    createdAt: Date;
    updatedAt: Date;
}
