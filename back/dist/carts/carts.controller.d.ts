import { CartsService } from './carts.service';
import { AddCartItemDto } from './dtos/add-cart-item.dto';
import { UpdateCartItemDto } from './dtos/update-cart-item.dto';
import type { AuthenticatedUser } from "../users/auth/strategies/jwt.strategy";
export declare class CartsController {
    private cartsService;
    constructor(cartsService: CartsService);
    getCart(user: AuthenticatedUser): Promise<{
        id: string;
        items: {
            id: string;
            productId: string;
            variantId: string | null;
            name: string;
            slug: string;
            imageUrl: string | null;
            unitPrice: number;
            discountPrice: number | null;
            quantity: number;
            lineTotal: number;
            stock: number | null;
        }[];
        itemCount: number;
        subtotal: number;
        total: number;
    }>;
    addItem(user: AuthenticatedUser, body: AddCartItemDto): Promise<{
        id: string;
        items: {
            id: string;
            productId: string;
            variantId: string | null;
            name: string;
            slug: string;
            imageUrl: string | null;
            unitPrice: number;
            discountPrice: number | null;
            quantity: number;
            lineTotal: number;
            stock: number | null;
        }[];
        itemCount: number;
        subtotal: number;
        total: number;
    }>;
    updateItem(user: AuthenticatedUser, itemId: string, body: UpdateCartItemDto): Promise<{
        id: string;
        items: {
            id: string;
            productId: string;
            variantId: string | null;
            name: string;
            slug: string;
            imageUrl: string | null;
            unitPrice: number;
            discountPrice: number | null;
            quantity: number;
            lineTotal: number;
            stock: number | null;
        }[];
        itemCount: number;
        subtotal: number;
        total: number;
    }>;
    removeItem(user: AuthenticatedUser, itemId: string): Promise<{
        id: string;
        items: {
            id: string;
            productId: string;
            variantId: string | null;
            name: string;
            slug: string;
            imageUrl: string | null;
            unitPrice: number;
            discountPrice: number | null;
            quantity: number;
            lineTotal: number;
            stock: number | null;
        }[];
        itemCount: number;
        subtotal: number;
        total: number;
    }>;
    clearCart(user: AuthenticatedUser): Promise<{
        id: string;
        items: {
            id: string;
            productId: string;
            variantId: string | null;
            name: string;
            slug: string;
            imageUrl: string | null;
            unitPrice: number;
            discountPrice: number | null;
            quantity: number;
            lineTotal: number;
            stock: number | null;
        }[];
        itemCount: number;
        subtotal: number;
        total: number;
    }>;
}
