"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyCart = exports.CartSchema = exports.CartItemSchema = void 0;
const zod_1 = require("zod");
/**
 * The frozen cart contract (shared by the NestJS backend and the Next frontend).
 *
 * Lives in top-level `shared/` so BOTH workspaces import identical shapes:
 *  - shop-back validates its egress at runtime with these schemas
 *  - shop-front parses/consumes these shapes
 *
 * Pure zod only — NO @tanstack/*, NO typeorm, NO node-only modules — so it
 * compiles cleanly under both build toolchains.
 *
 * Decimal-as-string landmine (same as the catalog contract): TypeORM returns
 * `decimal` columns (unitPrice / discountPrice) as JS STRINGS at runtime. The
 * backend converts them to Number in its projection mapper BEFORE calling
 * `.parse()`. Keep plain `z.number()` here — do NOT use z.string()/z.coerce.
 */
/**
 * A single line in the cart, projected for display. Carries the display fields
 * (name / slug / imageUrl) the UI needs so the cart page never has to fan out a
 * second request per row.
 */
exports.CartItemSchema = zod_1.z.object({
    id: zod_1.z.string(),
    productId: zod_1.z.string(),
    variantId: zod_1.z.string().nullable(),
    name: zod_1.z.string(),
    slug: zod_1.z.string(),
    imageUrl: zod_1.z.string().nullable(),
    unitPrice: zod_1.z.number(),
    discountPrice: zod_1.z.number().nullable(),
    quantity: zod_1.z.number().int(),
    // (discountPrice ?? unitPrice) * quantity, rounded to 2 decimals.
    lineTotal: zod_1.z.number(),
    // Nullable: a product with neither variant nor aggregate stock exposes none.
    stock: zod_1.z.number().int().nullable(),
});
/**
 * The whole cart. Money fields are plain numbers already rounded to 2 decimals
 * at the backend boundary so the UI only formats them.
 */
exports.CartSchema = zod_1.z.object({
    id: zod_1.z.string(),
    items: zod_1.z.array(exports.CartItemSchema),
    // Sum of item quantities (distinct from items.length).
    itemCount: zod_1.z.number().int(),
    subtotal: zod_1.z.number(),
    total: zod_1.z.number(),
});
/**
 * Empty-cart factory so every layer agrees on the zero shape (e.g. a signed-in
 * user with no cart yet, or the frontend's optimistic empty state).
 */
const emptyCart = () => ({
    id: "",
    items: [],
    itemCount: 0,
    subtotal: 0,
    total: 0,
});
exports.emptyCart = emptyCart;
