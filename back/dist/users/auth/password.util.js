"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const crypto_1 = require("crypto");
const KEY_LEN = 32;
const SALT_BYTES = 16;
function scrypt(password, salt, keylen) {
    return new Promise((resolve, reject) => {
        (0, crypto_1.scrypt)(password, salt, keylen, (err, derivedKey) => {
            if (err) {
                reject(err);
            }
            else {
                resolve(derivedKey);
            }
        });
    });
}
async function hashPassword(password) {
    const salt = (0, crypto_1.randomBytes)(SALT_BYTES).toString('hex');
    const hash = await scrypt(password, salt, KEY_LEN);
    return `${salt}.${hash.toString('hex')}`;
}
async function verifyPassword(password, stored) {
    const [salt, storedHash] = stored.split('.');
    if (!salt || !storedHash) {
        return false;
    }
    const hash = await scrypt(password, salt, KEY_LEN);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (storedBuf.length !== hash.length) {
        return false;
    }
    return (0, crypto_1.timingSafeEqual)(storedBuf, hash);
}
//# sourceMappingURL=password.util.js.map