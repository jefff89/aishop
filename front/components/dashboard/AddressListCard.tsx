import Link from "next/link";
import { MapPin } from "lucide-react";
import type { AddressContract } from "@shared/contract";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

interface AddressListCardProps {
  addresses: AddressContract[];
}

export function AddressListCard({ addresses }: AddressListCardProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MapPin className="size-5" />
          </div>
          <div>
            <CardTitle>Saved Addresses</CardTitle>
            <CardDescription>
              {addresses.length === 0
                ? "No saved shipping addresses yet"
                : `${addresses.length} saved ${addresses.length === 1 ? "address" : "addresses"}`}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No saved addresses yet — add one from your profile to reuse it at
            checkout.
          </p>
        ) : (
          <div className="space-y-3">
            {addresses.map((address) => (
              <div
                key={address.id}
                className="relative rounded-lg border bg-card p-3 text-sm text-card-foreground shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {address.firstName} {address.lastName}
                  </span>
                  {address.isDefault && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      Default
                    </span>
                  )}
                </div>

                <div className="mt-1 text-muted-foreground">
                  <p>{address.street}</p>
                  {address.apartment && <p>{address.apartment}</p>}
                  <p>
                    {address.city}, {address.state} {address.postalCode}
                  </p>
                  <p>{address.country}</p>
                  {address.phone && <p className="mt-1 text-xs">{address.phone}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
        <Link
          href="/profile"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Manage addresses
        </Link>
      </CardContent>
    </Card>
  );
}
