"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ADMIN_ROLE = void 0;
exports.hasAdminRole = hasAdminRole;
exports.ADMIN_ROLE = 'admin';
function hasAdminRole(user) {
    return user?.roles?.some((role) => role.name === exports.ADMIN_ROLE) ?? false;
}
//# sourceMappingURL=roles.util.js.map