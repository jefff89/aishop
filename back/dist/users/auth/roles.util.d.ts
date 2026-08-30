import type { AuthenticatedUser } from './strategies/jwt.strategy';
export declare const ADMIN_ROLE = "admin";
export declare function hasAdminRole(user: AuthenticatedUser | undefined): boolean;
