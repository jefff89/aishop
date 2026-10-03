import Link from "next/link";
import { getDashboardSummary } from "@/data/dashboard/dashboard";
import { ProfileDetailsForm } from "@/components/profile/ProfileDetailsForm";
import { AddressSection } from "@/components/profile/AddressSection";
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

/**
 * /profile — edit the signed-in shopper's personal details and saved
 * addresses.
 *
 * Data comes from the same dashboard aggregate the /dashboard page reads: one
 * round trip yields the `AccountProfileContract` (name, email, avatar, roles)
 * and the `AddressContract[]`, so profile and dashboard can never disagree.
 * The cart/orders slices ride along unused — an accepted cost of reusing the
 * aggregate instead of adding another read endpoint.
 */
export default async function ProfilePage() {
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
            <EmptyTitle>Failed to load profile</EmptyTitle>
            <EmptyDescription>{result.error}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              nativeButton={false}
              render={<Link href="/profile" />}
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

  const { profile, addresses } = result.data;

  // Same content shell as the other routes (mx-auto + max-w-7xl + px-4) so the
  // two-column layout lines up with the landing/search pages — the `container`
  // utility previously used here has no fixed cap (1536px at 2xl).
  return (
    <div className="mx-auto max-w-7xl min-h-screen px-4 py-8 md:py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Profile
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your photo, name, email, and saved addresses.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <ProfileDetailsForm profile={profile} />
        <AddressSection addresses={addresses} />
      </div>
    </div>
  );
}
