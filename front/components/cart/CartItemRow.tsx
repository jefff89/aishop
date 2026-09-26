"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import type { CartItemContract } from "@shared/contract";
import SafeImage from "@/components/SafeImage";
import { Button } from "@/components/ui/button";
import {
  removeCartItem,
  updateCartItemQuantity,
} from "@/data/cart/cart";
import { CART_QUERY_KEY } from "@/data/cart/cart-query";

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const IMAGE_SIZE = 160;

/**
 * One cart line: image, name, unit/line price, a quantity stepper, and a
 * remove control. Both mutations run server actions and write the authoritative
 * cart response into the shared ['cart'] cache, so totals and the header badge
 * stay in sync.
 */
export default function CartItemRow({ item }: { item: CartItemContract }) {
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: (quantity: number) =>
      updateCartItemQuantity(item.id, quantity),
    onSuccess: (result) => {
      if (result.ok) queryClient.setQueryData(CART_QUERY_KEY, result.cart);
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => removeCartItem(item.id),
    onSuccess: (result) => {
      if (result.ok) queryClient.setQueryData(CART_QUERY_KEY, result.cart);
    },
  });

  const pending = updateMutation.isPending || removeMutation.isPending;
  const atMinQuantity = item.quantity <= 1;

  return (
    <li className="flex gap-4 py-4">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
        <SafeImage
          src={item.imageUrl}
          alt={item.name}
          width={IMAGE_SIZE}
          height={IMAGE_SIZE}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-4">
          <h3 className="line-clamp-2 text-sm font-medium text-zinc-900">
            {item.name}
          </h3>
          <p className="shrink-0 text-sm font-semibold text-zinc-900">
            {priceFormatter.format(item.lineTotal)}
          </p>
        </div>

        <p className="text-xs text-zinc-500">
          {priceFormatter.format(item.unitPrice)} each
          {item.discountPrice != null &&
            item.discountPrice < item.unitPrice && (
              <span className="ml-2 text-emerald-600">
                {priceFormatter.format(item.discountPrice)} deal
              </span>
            )}
        </p>

        <div className="mt-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Decrease quantity"
            disabled={pending || atMinQuantity}
            onClick={() => updateMutation.mutate(item.quantity - 1)}
          >
            <Minus />
          </Button>
          <span
            data-testid="cart-item-quantity"
            className="w-6 text-center text-sm tabular-nums"
          >
            {updateMutation.isPending ? (
              <Loader2 className="mx-auto animate-spin" />
            ) : (
              item.quantity
            )}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Increase quantity"
            disabled={pending}
            onClick={() => updateMutation.mutate(item.quantity + 1)}
          >
            <Plus />
          </Button>

          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto text-destructive"
            aria-label={`Remove ${item.name} from cart`}
            disabled={pending}
            onClick={() => removeMutation.mutate()}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </li>
  );
}
