"use server";

import { headers } from "next/headers";
import { get, post, patch, del } from "@/utils/fetch";
import { isOriginAllowed } from "@/utils/csrf";
import { CartSchema, emptyCart, type CartContract } from "@shared/contract";

/**
 * Cart server actions.
 *
 * Every call runs on the Next server so the httpOnly `Authentication` cookie is
 * forwarded to the Nest backend via `@/utils/fetch` (the browser never talks to
 * the backend directly and the JWT is never exposed to JS).
 *
 * Mutations run the same origin allowlist check the auth actions use (CSRF
 * defense-in-depth on top of the SameSite cookie), and all responses are
 * validated against the frozen `CartSchema` before crossing back to the client.
 */
export type CartActionResult =
  | { ok: true; cart: CartContract }
  | { ok: false; status: number; error: string };

/** Read the signed-in user's cart; an anonymous/empty cart is a valid empty. */
export async function getCart(): Promise<CartContract> {
  try {
    const res = await get("carts");
    if (!res.ok) {
      return emptyCart();
    }
    return CartSchema.parse(await res.json());
  } catch (error) {
    console.error("[cart] getCart failed:", error);
    return emptyCart();
  }
}

async function mutationGuard(): Promise<CartActionResult | null> {
  const requestHeaders = await headers();
  if (!isOriginAllowed(requestHeaders)) {
    // Inlined (not forbiddenOriginResponse()) so `ok` stays the literal `false`
    // required by the CartActionResult discriminated union.
    return { ok: false, status: 403, error: "Forbidden origin" };
  }
  return null;
}

async function toResult(res: Response): Promise<CartActionResult> {
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error:
        res.status === 401
          ? "Please sign in to manage your cart."
          : "Cart request failed. Please try again.",
    };
  }
  return { ok: true, cart: CartSchema.parse(await res.json()) };
}

/** Add a product/variant line (or bump an existing line's quantity). */
export async function addToCartItem(input: {
  productId: string;
  variantId?: string | null;
  quantity?: number;
}): Promise<CartActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await post("carts/items", {
      productId: input.productId,
      ...(input.variantId ? { variantId: input.variantId } : {}),
      quantity: input.quantity ?? 1,
    });
    return toResult(res);
  } catch (error) {
    console.error("[cart] addToCartItem failed:", error);
    return { ok: false, status: 500, error: "Could not add to cart." };
  }
}

/** Set an absolute quantity on a line the caller owns. */
export async function updateCartItemQuantity(
  itemId: string,
  quantity: number,
): Promise<CartActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await patch(
      `carts/items/${encodeURIComponent(itemId)}`,
      { quantity },
    );
    return toResult(res);
  } catch (error) {
    console.error("[cart] updateCartItemQuantity failed:", error);
    return { ok: false, status: 500, error: "Could not update the cart." };
  }
}

/** Remove a single line the caller owns. */
export async function removeCartItem(
  itemId: string,
): Promise<CartActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await del(`carts/items/${encodeURIComponent(itemId)}`);
    return toResult(res);
  } catch (error) {
    console.error("[cart] removeCartItem failed:", error);
    return { ok: false, status: 500, error: "Could not remove the item." };
  }
}

/** Empty the caller's cart. */
export async function clearCart(): Promise<CartActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await del("carts");
    return toResult(res);
  } catch (error) {
    console.error("[cart] clearCart failed:", error);
    return { ok: false, status: 500, error: "Could not clear the cart." };
  }
}

