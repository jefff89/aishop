import type { User } from "../users/user.entity";
export declare class Role {
    id: number;
    name: string;
    users: User[];
}
