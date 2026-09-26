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
export const CartItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  variantId: z.string().nullable(),
  name: z.string(),
  slug: z.string(),
  imageUrl: z.string().nullable(),
  unitPrice: z.number(),
  discountPrice: z.number().nullable(),
  quantity: z.number().int(),
  // (discountPrice ?? unitPrice) * quantity, rounded to 2 decimals.
  lineTotal: z.number(),
  // Nullable: a product with neither variant nor aggregate stock exposes none.
  stock: z.number().int().nullable(),
});

export type CartItemContract = z.infer<typeof CartItemSchema>;

/**
 * The whole cart. Money fields are plain numbers already rounded to 2 decimals
 * at the backend boundary so the UI only formats them.
 */
export const CartSchema = z.object({
  id: z.string(),
  items: z.array(CartItemSchema),
  // Sum of item quantities (distinct from items.length).
  itemCount: z.number().int(),
  subtotal: z.number(),
  total: z.number(),
});

export type CartContract = z.infer<typeof CartSchema>;

/**
 * Empty-cart factory so every layer agrees on the zero shape (e.g. a signed-in
 * user with no cart yet, or the frontend's optimistic empty state).
 */
export const emptyCart = (): CartContract => ({
  id: "",
  items: [],
  itemCount: 0,
  subtotal: 0,
  total: 0,
});
