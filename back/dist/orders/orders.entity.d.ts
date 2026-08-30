import { Address } from '../addresses/addresses.entity';
import type { Product } from "../products/product.entity";
import type { ProductVariant } from "../product_variants/product-variant.entity";
export declare class Order {
    id: string;
    userId: string;
    user?: import('src/users/user.entity').User | null;
    totalAmount: number;
    status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
    shippingAddress: {
        street: string;
        city: string;
        state: string;
        zipCode: string;
        country: string;
    };
    trackingNumber: string;
    lineItems: OrderLineItem[];
    billingAddress: Address;
    shippingAddressSnapshot: object;
    createdAt: Date;
    updatedAt: Date;
}
export declare class OrderLineItem {
    id: string;
    order: Order;
    productId: string;
    product?: Product;
    variantId: string | null;
    variant?: ProductVariant | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    createdAt: Date;
    updatedAt: Date;
}
