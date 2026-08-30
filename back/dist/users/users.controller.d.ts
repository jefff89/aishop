import { CreateUserDto } from './dtos/create-user-dto';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dtos/update-user-dto';
import { AuthService } from './auth/auth.service';
import type { Response } from 'express';
import { User } from './user.entity';
import type { AuthenticatedUser } from './auth/strategies/jwt.strategy';
export declare class UsersController {
    private usersService;
    private authService;
    constructor(usersService: UsersService, authService: AuthService);
    whoAmI(user: AuthenticatedUser): {
        id: string;
    };
    signout(res: Response): Response<any, Record<string, any>>;
    createUser(body: CreateUserDto): Promise<User>;
    signin(user: User, response: Response): void;
    findUsersWithEmail(email: string): Promise<User[]>;
    findUserById(id: string, current: AuthenticatedUser): Promise<User>;
    removeUserById(id: string, current: AuthenticatedUser): Promise<User>;
    updateUserById(id: string, body: UpdateUserDto, current: AuthenticatedUser): Promise<User>;
    private assertCanAccess;
}
