import { Repository } from 'typeorm';
import { Cart } from './carts.entity';
import { CartItem } from './cart-item.entity';
import { Product } from "../products/product.entity";
import { ProductVariant } from "../product_variants/product-variant.entity";
import { type CartContract } from '@shared/contract';
import { AddCartItemDto } from './dtos/add-cart-item.dto';
export declare class CartsService {
    private cartRepo;
    private cartItemRepo;
    private productRepo;
    private variantRepo;
    constructor(cartRepo: Repository<Cart>, cartItemRepo: Repository<CartItem>, productRepo: Repository<Product>, variantRepo: Repository<ProductVariant>);
    getCart(userId: string): Promise<CartContract>;
    addItem(userId: string, dto: AddCartItemDto): Promise<CartContract>;
    updateItemQuantity(userId: string, itemId: string, quantity: number): Promise<CartContract>;
    removeItem(userId: string, itemId: string): Promise<CartContract>;
    clearCart(userId: string): Promise<CartContract>;
    private findCart;
    private getOrCreateCart;
    private findOwnedItem;
    private resolveUnitPrice;
    private toContract;
}
