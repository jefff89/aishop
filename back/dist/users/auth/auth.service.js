"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const users_service_1 = require("../users.service");
const ms_1 = __importDefault(require("ms"));
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const password_util_1 = require("./password.util");
const cookie_1 = require("./cookie");
let AuthService = class AuthService {
    usersService;
    configService;
    jwtService;
    constructor(usersService, configService, jwtService) {
        this.usersService = usersService;
        this.configService = configService;
        this.jwtService = jwtService;
    }
    async signup(email, password) {
        const user = await this.usersService.find(email);
        if (user.length) {
            throw new common_1.BadRequestException('email in use');
        }
        const result = await (0, password_util_1.hashPassword)(password);
        const newUser = await this.usersService.create(email, result);
        return newUser;
    }
    login(user, response) {
        const expires = new Date();
        expires.setMilliseconds(expires.getMilliseconds() +
            (0, ms_1.default)(this.configService.getOrThrow('JWT_EXPIRATION')));
        const tokenPayload = {
            userId: user?.id,
        };
        const token = this.jwtService.sign(tokenPayload);
        response.cookie('Authentication', token, {
            ...(0, cookie_1.authCookieOptions)(),
            expires,
        });
        response.json({ tokenPayload });
    }
    async signin(email, password) {
        const [user] = await this.usersService.find(email);
        if (!user) {
            throw new common_1.NotFoundException('user not found');
        }
        const valid = await (0, password_util_1.verifyPassword)(password, user.password);
        if (!valid) {
            throw new common_1.BadRequestException('bad password');
        }
        return user;
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [users_service_1.UsersService,
        config_1.ConfigService,
        jwt_1.JwtService])
], AuthService);
//# sourceMappingURL=auth.service.js.map