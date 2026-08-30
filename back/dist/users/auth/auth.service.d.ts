import { UsersService } from '../users.service';
import { ConfigService } from '@nestjs/config';
import { User } from '../user.entity';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
export declare class AuthService {
    private usersService;
    private readonly configService;
    private readonly jwtService;
    constructor(usersService: UsersService, configService: ConfigService, jwtService: JwtService);
    signup(email: string, password: string): Promise<User>;
    login(user: User, response: Response): void;
    signin(email: string, password: string): Promise<User>;
}
