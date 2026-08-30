import { Role } from "../roles/role.entity";
import type { Address } from "../addresses/addresses.entity";
import type { Cart } from "../carts/carts.entity";
import type { Order } from "../orders/orders.entity";
import type { Report } from "../reports/report.entity";
export declare class User {
    id: string;
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    createdAt: Date;
    updatedAt: Date;
    addresses: Address[];
    carts: Cart[];
    orders: Order[];
    reports: Report[];
    roles: Role[];
    logInsert(): void;
    logUpdate(): void;
    logRemove(): void;
}
