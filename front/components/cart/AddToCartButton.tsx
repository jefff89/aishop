"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/AuthProvider";
import { addToCartItem } from "@/data/cart/cart";
import { CART_QUERY_KEY } from "@/data/cart/cart-query";

/**
 * Add-to-cart control rendered on a product card (or a product detail surface).
 *
 * Runs the `addToCartItem` server action (cookie stays httpOnly on the server)
 * and writes the returned cart straight into the shared ['cart'] cache entry so
 * the header badge and the cart page update without a refetch. A 401/403 from
 * the backend is surfaced inline rather than thrown.
 *
 * `variantId` / `quantity` let the product page add the exact line the shopper
 * configured; both default to the card's behavior (no variant, one unit).
 */
export default function AddToCartButton({
  productId,
  variantId = null,
  quantity = 1,
}: {
  productId: string;
  variantId?: string | null;
  quantity?: number;
}) {
  const { isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => addToCartItem({ productId, variantId, quantity }),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.setQueryData(CART_QUERY_KEY, result.cart);
        setMessage("Added to cart");
      } else {
        setMessage(result.error);
      }
    },
    onError: () => setMessage("Could not add to cart."),
  });

  if (!isSignedIn) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        disabled
        title="Sign in to add items to your cart"
      >
        <ShoppingCart data-icon="inline-start" />
        Sign in to add
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="default"
        size="sm"
        className="w-full"
        disabled={mutation.isPending}
        onClick={() => {
          setMessage(null);
          mutation.mutate();
        }}
      >
        {mutation.isPending ? (
          <Loader2 data-icon="inline-start" className="animate-spin" />
        ) : mutation.isSuccess ? (
          <Check data-icon="inline-start" />
        ) : (
          <ShoppingCart data-icon="inline-start" />
        )}
        {mutation.isPending ? "Adding…" : "Add to cart"}
      </Button>
      {message && (
        <p role="status" className="text-xs text-zinc-500">
          {message}
        </p>
      )}
    </div>
  );
}
