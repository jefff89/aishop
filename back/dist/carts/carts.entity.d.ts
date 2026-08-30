import type { CartItem } from './cart-item.entity';
import type { User } from "../users/user.entity";
export declare class Cart {
    id: string;
    userId: string;
    user?: User;
    items: CartItem[];
    paymentIntentId: string;
    createdAt: Date;
    updatedAt: Date;
}
