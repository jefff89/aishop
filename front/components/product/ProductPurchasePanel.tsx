"use client";

import { useId, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { ProductDetail, ProductVariantItem } from "@shared/contract";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import AddToCartButton from "@/components/cart/AddToCartButton";

// Render prices once via a shared formatter (avoids re-allocating Intl per render).
const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Cap the stepper when the backend exposes no stock for this product.
const MAX_QUANTITY_WITHOUT_STOCK = 10;

/** "size: M, color: Red" (or the SKU alone) plus the variant's price. */
function variantLabel(variant: ProductVariantItem): string {
  const options = variant.options
    ? Object.entries(variant.options)
        .map(([key, value]) => `${key}: ${String(value)}`)
        .join(", ")
    : "";
  return `${options || variant.sku} — ${priceFormatter.format(variant.price)}`;
}

/**
 * The interactive half of the product page: variant choice, quantity and the
 * add-to-cart control.
 *
 * A client component purely for its local state — the product payload itself is
 * server-fetched and passed in as a plain prop. It delegates the actual mutation
 * to the shared `AddToCartButton`, so the product page adds to the cart through
 * exactly the same `addToCartItem` action + `['cart']` cache write as a card, and
 * the header badge stays in sync.
 *
 * Stock is informational only: it bounds the stepper but never blocks the add
 * (the backend cart does not enforce stock, and an aggregate `totalStock` of 0
 * cannot be distinguished from "unset").
 */
export default function ProductPurchasePanel({
  product,
}: {
  product: ProductDetail;
}) {
  const variantSelectId = useId();
  const quantityLabelId = useId();
  const [variantId, setVariantId] = useState<string | null>(
    product.variants[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);

  const selectedVariant =
    product.variants.find((variant) => variant.id === variantId) ?? null;

  // A selected variant's price wins; otherwise the product's "from" price — the
  // same number the catalog card showed.
  const unitPrice = selectedVariant ? selectedVariant.price : product.price;
  const compareAtPrice = selectedVariant?.compareAtPrice ?? null;
  const stock = selectedVariant ? selectedVariant.stock : product.totalStock;
  const maxQuantity =
    stock > 0 ? Math.max(stock, 1) : MAX_QUANTITY_WITHOUT_STOCK;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline gap-2">
        <p className="text-3xl font-semibold text-zinc-900">
          {priceFormatter.format(unitPrice)}
        </p>
        {compareAtPrice != null && compareAtPrice > unitPrice && (
          <p className="text-sm text-zinc-400">
            <span className="line-through">
              {priceFormatter.format(compareAtPrice)}
            </span>
          </p>
        )}
      </div>

      {product.variants.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={variantSelectId}>Variant</Label>
          <select
            id={variantSelectId}
            value={variantId ?? ""}
            onChange={(event) => {
              setVariantId(event.target.value || null);
              // A new variant is a new line in the cart: restart at one.
              setQuantity(1);
            }}
            className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 transition-colors outline-none focus-visible:border-zinc-400 focus-visible:ring-3 focus-visible:ring-zinc-200"
          >
            {product.variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variantLabel(variant)}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <p id={quantityLabelId} className="text-sm font-medium text-zinc-900">
          Quantity
        </p>
        <div
          role="group"
          aria-labelledby={quantityLabelId}
          className="flex items-center gap-2"
        >
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Decrease quantity"
            disabled={quantity <= 1}
            onClick={() => setQuantity((current) => Math.max(1, current - 1))}
          >
            <Minus aria-hidden="true" />
          </Button>
          <span
            aria-live="polite"
            className="min-w-8 text-center text-sm font-medium text-zinc-900"
          >
            {quantity}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Increase quantity"
            disabled={quantity >= maxQuantity}
            onClick={() =>
              setQuantity((current) => Math.min(maxQuantity, current + 1))
            }
          >
            <Plus aria-hidden="true" />
          </Button>
          {stock > 0 && (
            <span className="ml-1 text-xs text-zinc-500">
              {stock} available
            </span>
          )}
        </div>
      </div>

      <AddToCartButton
        productId={product.id}
        variantId={variantId}
        quantity={quantity}
      />
    </div>
  );
}
