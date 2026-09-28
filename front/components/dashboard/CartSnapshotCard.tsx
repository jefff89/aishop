import Link from "next/link";
import { ShoppingBag, ArrowRight } from "lucide-react";
import type { CartContract } from "@shared/contract";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface CartSnapshotCardProps {
  cart: CartContract;
}

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function CartSnapshotCard({ cart }: CartSnapshotCardProps) {
  const hasItems = cart.items.length > 0;

  return (
    <Card className="flex h-full flex-col justify-between">
      <div>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ShoppingBag className="size-5" />
            </div>
            <div>
              <CardTitle>Current Cart</CardTitle>
              <CardDescription>
                {hasItems
                  ? `${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"} awaiting checkout`
                  : "Your cart is currently empty"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {hasItems ? (
            <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span>{priceFormatter.format(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-medium text-foreground">
                <span>Estimated Total</span>
                <span className="text-base text-primary">
                  {priceFormatter.format(cart.total)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ready to explore? Browse our trending products and fill your cart.
            </p>
          )}
        </CardContent>
      </div>

      <CardFooter>
        <Button
          nativeButton={false}
          render={<Link href={hasItems ? "/cart" : "/"} />}
          className="w-full"
        >
          {hasItems ? (
            <>
              Go to Cart <ArrowRight data-icon="inline-end" />
            </>
          ) : (
            "Start Shopping"
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
