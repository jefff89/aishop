import type { User } from '../users/user.entity';
export declare class Address {
    id: string;
    user: User;
    firstName: string;
    lastName: string;
    phone: string;
    street: string;
    apartment: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    isDefault: boolean;
    metadata: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
}
