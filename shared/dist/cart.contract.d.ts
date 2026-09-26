import { z } from "zod";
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
export declare const CartItemSchema: z.ZodObject<{
    id: z.ZodString;
    productId: z.ZodString;
    variantId: z.ZodNullable<z.ZodString>;
    name: z.ZodString;
    slug: z.ZodString;
    imageUrl: z.ZodNullable<z.ZodString>;
    unitPrice: z.ZodNumber;
    discountPrice: z.ZodNullable<z.ZodNumber>;
    quantity: z.ZodNumber;
    lineTotal: z.ZodNumber;
    stock: z.ZodNullable<z.ZodNumber>;
}, z.core.$strip>;
export type CartItemContract = z.infer<typeof CartItemSchema>;
/**
 * The whole cart. Money fields are plain numbers already rounded to 2 decimals
 * at the backend boundary so the UI only formats them.
 */
export declare const CartSchema: z.ZodObject<{
    id: z.ZodString;
    items: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        productId: z.ZodString;
        variantId: z.ZodNullable<z.ZodString>;
        name: z.ZodString;
        slug: z.ZodString;
        imageUrl: z.ZodNullable<z.ZodString>;
        unitPrice: z.ZodNumber;
        discountPrice: z.ZodNullable<z.ZodNumber>;
        quantity: z.ZodNumber;
        lineTotal: z.ZodNumber;
        stock: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
    itemCount: z.ZodNumber;
    subtotal: z.ZodNumber;
    total: z.ZodNumber;
}, z.core.$strip>;
export type CartContract = z.infer<typeof CartSchema>;
/**
 * Empty-cart factory so every layer agrees on the zero shape (e.g. a signed-in
 * user with no cart yet, or the frontend's optimistic empty state).
 */
export declare const emptyCart: () => CartContract;
