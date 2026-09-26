"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { cartQueryOptions } from "@/data/cart/cart-query";

/**
 * Header cart entry point. Reads the shared ['cart'] cache entry (populated by
 * the cart page and every add/update/remove action) and shows the summed
 * quantity as a badge. The query is only enabled for signed-in users, so an
 * anonymous visitor never hits the guarded cart endpoint.
 */
export default function CartLink() {
  const { isSignedIn } = useAuth();
  const { data } = useQuery({ ...cartQueryOptions(), enabled: isSignedIn });
  const count = data?.itemCount ?? 0;

  return (
    <Link
      href="/cart"
      aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
      className="relative flex items-center gap-2 rounded-lg px-3 py-2 transition-colors hover:bg-gray-700"
    >
      <ShoppingCart size={20} />
      <span className="font-medium">Cart</span>
      {count > 0 && (
        <span
          data-testid="cart-count"
          className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-600 px-1 text-xs font-semibold text-white"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
