"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import type { CartContract } from "@shared/contract";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { clearCart } from "@/data/cart/cart";
import { CART_QUERY_KEY } from "@/data/cart/cart-query";

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/**
 * Order summary: subtotal, total, a (placeholder) checkout button, and the
 * clear-cart action. Clearing writes the returned empty cart into the shared
 * ['cart'] cache so every consumer empties at once.
 */
export default function CartSummary({ cart }: { cart: CartContract }) {
  const queryClient = useQueryClient();

  const clearMutation = useMutation({
    mutationFn: () => clearCart(),
    onSuccess: (result) => {
      if (result.ok) queryClient.setQueryData(CART_QUERY_KEY, result.cart);
    },
  });

  return (
    <aside className="h-fit rounded-xl border border-zinc-200 bg-white p-4 lg:sticky lg:top-4">
      <h2 className="text-base font-semibold text-zinc-900">Order summary</h2>

      <dl className="mt-4 space-y-2 text-sm text-zinc-600">
        <div className="flex items-center justify-between">
          <dt>
            Subtotal ({cart.itemCount}{" "}
            {cart.itemCount === 1 ? "item" : "items"})
          </dt>
          <dd>{priceFormatter.format(cart.subtotal)}</dd>
        </div>
        <div className="flex items-center justify-between text-base font-semibold text-zinc-900">
          <dt>Total</dt>
          <dd data-testid="cart-total">{priceFormatter.format(cart.total)}</dd>
        </div>
      </dl>

      <Separator className="my-4" />

      <Button className="w-full" disabled title="Checkout is coming soon">
        Checkout
      </Button>
      <Button
        variant="ghost"
        className="mt-2 w-full text-destructive"
        disabled={clearMutation.isPending}
        onClick={() => clearMutation.mutate()}
      >
        {clearMutation.isPending && (
          <Loader2 data-icon="inline-start" className="animate-spin" />
        )}
        Clear cart
      </Button>
    </aside>
  );
}
