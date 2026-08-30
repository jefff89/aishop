import { RolesService } from './roles.service';
import { CreateRoleDto } from './dtos/create-role-dto';
import { AssignRoleDto } from './dtos/assign-role-dto';
export declare class RolesController {
    private rolesService;
    constructor(rolesService: RolesService);
    createRole(body: CreateRoleDto): Promise<void>;
    assignRoleToUser(body: AssignRoleDto): Promise<void>;
}
