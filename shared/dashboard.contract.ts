import { z } from "zod";
import { CartSchema } from "./cart.contract.js";

/**
 * The frozen customer-dashboard contract (shared by the NestJS backend and the
 * Next frontend).
 *
 * Lives in top-level `shared/` so BOTH workspaces import identical shapes:
 *  - shop-back validates its egress at runtime with these schemas
 *  - shop-front parses/consumes these shapes
 *
 * Pure zod only — NO @tanstack/*, NO typeorm, NO node-only modules — so it
 * compiles cleanly under both build toolchains.
 *
 * The dashboard is an AGGREGATE read: one round trip feeds the whole
 * `/dashboard` page. It REUSES `CartSchema` instead of redeclaring the cart's
 * money fields, so the cart page and the dashboard can never disagree about
 * totals.
 *
 * Decimal-as-string landmine (same as the catalog/cart contracts): TypeORM
 * returns `decimal` columns (order `totalAmount`) as JS STRINGS at runtime. The
 * backend converts them to Number in its projection mapper BEFORE calling
 * `.parse()`. Keep plain `z.number()` here — do NOT use z.string()/z.coerce.
 */

/**
 * The Order lifecycle, mirrored from the Order entity's `status` union. The
 * backend normalizes an out-of-enum value to `pending` at its boundary, so this
 * list is the single source of truth for both the wire schema and that guard.
 */
export const ORDER_STATUSES = [
  "pending",
  "paid",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const OrderStatusSchema = z.enum(ORDER_STATUSES);

/**
 * The signed-in shopper's own account summary.
 *
 * `roles` carries role NAMES only (never role ids or the join rows), and
 * `memberSince` is an ISO-8601 string so the wire shape never depends on the
 * Date serializer of either toolchain. firstName / lastName are nullable to
 * mirror the User entity columns (an account can exist with just an email).
 */
export const AccountProfileSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  // Profile image: an https URL or a downscaled data:image/* URL chosen on the
  // profile page, or null when the shopper has no avatar yet. Stored in a
  // nullable `text` column on the user row (see User.avatarUrl).
  avatarUrl: z.string().nullable(),
  roles: z.array(z.string()),
  memberSince: z.string(),
});

export type AccountProfileContract = z.infer<typeof AccountProfileSchema>;

/**
 * A saved address, projected for display. Deliberately NOT the raw entity: the
 * `user` relation, `metadata` and the timestamps are dropped so no internal
 * column can leak (same egress rule as the catalog card / cart line).
 *
 * The owner is implied by the request (a dashboard is always scoped to
 * `request.user`), which is why no userId rides on the wire.
 */
export const AddressSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string().nullable(),
  street: z.string(),
  apartment: z.string().nullable(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  country: z.string(),
  isDefault: z.boolean(),
});

export type AddressContract = z.infer<typeof AddressSchema>;

/**
 * One row of the order history — the header a dashboard list needs, not the
 * whole order. `trackingNumber` is nullable (an unshipped order has none) and
 * the money field follows the same number-not-string rule as the cart.
 *
 * `itemCount` is the summed quantity of the order's lines (distinct from the
 * number of lines), matching the cart's `itemCount` meaning.
 */
export const OrderSummarySchema = z.object({
  id: z.string(),
  status: OrderStatusSchema,
  totalAmount: z.number(),
  itemCount: z.number().int(),
  // ISO-8601 string, same reasoning as `memberSince` above.
  placedAt: z.string(),
  trackingNumber: z.string().nullable(),
});

export type OrderSummaryContract = z.infer<typeof OrderSummarySchema>;

/**
 * The whole `/dashboard` payload: account, cart, saved addresses and the order
 * history rollup. `orderCount` counts EVERY order (including cancelled ones)
 * while `lifetimeSpend` excludes cancelled orders — the two are intentionally
 * not derivable from one another.
 */
export const DashboardSummarySchema = z.object({
  profile: AccountProfileSchema,
  cart: CartSchema,
  addresses: z.array(AddressSchema),
  orderCount: z.number().int(),
  lifetimeSpend: z.number(),
  recentOrders: z.array(OrderSummarySchema),
});

export type DashboardSummaryContract = z.infer<typeof DashboardSummarySchema>;
