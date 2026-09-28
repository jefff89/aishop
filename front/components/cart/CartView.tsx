"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import type { CartContract } from "@shared/contract";
import { Button } from "@/components/ui/button";
import { cartQueryOptions } from "@/data/cart/cart-query";
import CartItemRow from "@/components/cart/CartItemRow";
import CartSummary from "@/components/cart/CartSummary";

/**
 * Client cart surface. Hydrated with the server-fetched cart (`initialData`) so
 * the first paint already shows the real contents; subsequent mutations write
 * the authoritative response into the same ['cart'] cache entry.
 */
export default function CartView({
  initialCart,
}: {
  initialCart: CartContract;
}) {
  const { data } = useQuery({ ...cartQueryOptions(), initialData: initialCart });
  const cart = data ?? initialCart;

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
        <ShoppingCart className="size-10 text-zinc-400" aria-hidden="true" />
        <div>
          <p className="text-base font-medium text-zinc-900">
            Your cart is empty
          </p>
          <p className="text-sm text-zinc-500">
            Browse the catalog and add something you like.
          </p>
        </div>
        <Button nativeButton={false} render={<Link href="/" />}>
          Continue shopping
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <ul className="divide-y divide-zinc-200">
        {cart.items.map((item) => (
          <CartItemRow key={item.id} item={item} />
        ))}
      </ul>
      <CartSummary cart={cart} />
    </div>
  );
}
