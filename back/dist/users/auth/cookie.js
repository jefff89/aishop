"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authCookieOptions = authCookieOptions;
function authCookieOptions() {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.COOKIE_SECURE !== 'false',
    };
}
//# sourceMappingURL=cookie.js.map