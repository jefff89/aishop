import { Package, Clock, ExternalLink } from "lucide-react";
import type { OrderSummaryContract } from "@shared/contract";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

interface OrdersCardProps {
  orderCount: number;
  lifetimeSpend: number;
  recentOrders: OrderSummaryContract[];
}

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function getStatusBadgeClass(status: OrderSummaryContract["status"]): string {
  switch (status) {
    case "paid":
    case "delivered":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
    case "shipped":
      return "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20";
    case "cancelled":
      return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20";
    case "pending":
    default:
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
  }
}

export function OrdersCard({
  orderCount,
  lifetimeSpend,
  recentOrders,
}: OrdersCardProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Package className="size-5" />
            </div>
            <div>
              <CardTitle>Order History</CardTitle>
              <CardDescription>
                {orderCount === 0
                  ? "You have not placed any orders yet"
                  : `${orderCount} total ${orderCount === 1 ? "order" : "orders"}`}
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-lg bg-muted/40 px-3 py-2 text-xs">
            <div>
              <span className="text-muted-foreground">Orders: </span>
              <span className="font-semibold text-foreground">{orderCount}</span>
            </div>
            <div className="h-3 w-px bg-border" />
            <div>
              <span className="text-muted-foreground">Spend: </span>
              <span className="font-semibold text-primary">
                {priceFormatter.format(lifetimeSpend)}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {recentOrders.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            No past orders to display.
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border">
            {recentOrders.map((order) => {
              const placedFormatted = new Intl.DateTimeFormat("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(order.placedAt));

              return (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium">
                        Order #{order.id.slice(0, 8)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${getStatusBadgeClass(
                          order.status,
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="size-3.5" />
                      <span>{placedFormatted}</span>
                      <span>•</span>
                      <span>
                        {order.itemCount}{" "}
                        {order.itemCount === 1 ? "item" : "items"}
                      </span>
                    </div>

                    {order.trackingNumber && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <span>Tracking:</span>
                        <span className="font-mono">{order.trackingNumber}</span>
                      </div>
                    )}
                  </div>

                  <div className="text-right sm:self-center">
                    <span className="text-sm font-semibold text-foreground">
                      {priceFormatter.format(order.totalAmount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
