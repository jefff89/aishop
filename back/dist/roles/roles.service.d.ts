import { Role } from './role.entity';
import { Repository } from 'typeorm';
import { User } from "../users/user.entity";
export declare class RolesService {
    private roleRepo;
    private userRepo;
    constructor(roleRepo: Repository<Role>, userRepo: Repository<User>);
    create(name: string): Promise<Role>;
    assign(userId: string, roleId: number): Promise<void>;
}
