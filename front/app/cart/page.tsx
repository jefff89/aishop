import type { Metadata } from "next";
import { getCart } from "@/data/cart/cart";
import CartView from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review and update the items in your cart.",
};

/**
 * /cart — server component. The proxy already redirects anonymous visitors to
 * "/" (only "/" is public), so by here the session is valid and the cart is
 * fetched server-side with the httpOnly cookie, then handed to the client view
 * as initial data (no loading flash).
 */
export default async function CartPage() {
  const cart = await getCart();

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
        Your Cart
      </h1>
      <CartView initialCart={cart} />
    </main>
  );
}
