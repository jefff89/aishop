import Link from "next/link";
import { getDashboardSummary } from "@/data/dashboard/dashboard";
import { ProfileCard } from "@/components/dashboard/ProfileCard";
import { CartSnapshotCard } from "@/components/dashboard/CartSnapshotCard";
import { AddressListCard } from "@/components/dashboard/AddressListCard";
import { OrdersCard } from "@/components/dashboard/OrdersCard";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { Lock, AlertCircle } from "lucide-react";

export default async function DashboardPage() {
  const result = await getDashboardSummary();

  if (!result.ok) {
    if (result.status === 401) {
      return (
        <div className="mx-auto flex max-w-7xl min-h-[70vh] items-center justify-center px-4 py-12">
          <Empty className="max-w-md border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Lock className="size-5" />
              </EmptyMedia>
              <EmptyTitle>Sign in required</EmptyTitle>
              <EmptyDescription>{result.error}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button nativeButton={false} render={<Link href="/" />} className="w-full">
                Back to Home
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      );
    }

    return (
      <div className="mx-auto flex max-w-7xl min-h-[70vh] items-center justify-center px-4 py-12">
        <Empty className="max-w-md border">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-destructive/10 text-destructive">
              <AlertCircle className="size-5" />
            </EmptyMedia>
            <EmptyTitle>Failed to load dashboard</EmptyTitle>
            <EmptyDescription>{result.error}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              nativeButton={false}
              render={<Link href="/dashboard" />}
              variant="outline"
              className="w-full"
            >
              Retry
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  const { profile, cart, addresses, orderCount, lifetimeSpend, recentOrders } =
    result.data;

  // Same content shell as the landing/search pages (mx-auto + max-w-7xl + px-4)
  // so every route lines up at the same width. Tailwind's `container` utility is
  // deliberately NOT used here: it has no fixed cap and steps up to 1536px at
  // the 2xl breakpoint, which left this page wider than the rest of the app.
  return (
    <div className="mx-auto max-w-7xl min-h-screen px-4 py-8 md:py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          My Account
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View your profile details, active cart, saved addresses, and order
          history.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Profile Details */}
        <div className="col-span-1">
          <ProfileCard profile={profile} />
        </div>

        {/* Cart Snapshot */}
        <div className="col-span-1">
          <CartSnapshotCard cart={cart} />
        </div>

        {/* Addresses */}
        <div className="col-span-1">
          <AddressListCard addresses={addresses} />
        </div>

        {/* Order History */}
        <div className="col-span-1 md:col-span-2 lg:col-span-3">
          <OrdersCard
            orderCount={orderCount}
            lifetimeSpend={lifetimeSpend}
            recentOrders={recentOrders}
          />
        </div>
      </div>
    </div>
  );
}

