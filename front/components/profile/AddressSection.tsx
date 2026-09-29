"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, Plus } from "lucide-react";
import type { AddressContract } from "@shared/contract";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  createAddress,
  deleteAddress,
  updateAddress,
} from "@/data/profile/addresses";
import { addressFormSchema, type AddressFormValues } from "@/schema/schema";

const EMPTY_ADDRESS: AddressFormValues = {
  firstName: "",
  lastName: "",
  phone: "",
  street: "",
  apartment: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
  isDefault: false,
};

interface AddressSectionProps {
  addresses: AddressContract[];
}

/**
 * Address book for the profile page: list, add, edit and delete saved
 * addresses. All mutations are Server Actions (cookie stays httpOnly on the
 * server); on success `router.refresh()` re-renders the server components so
 * the list and the dashboard card update from the source of truth.
 *
 * Deletion is a two-step confirm (Delete -> Confirm) instead of a browser
 * confirm() so it works without native dialogs.
 */
export function AddressSection({ addresses }: AddressSectionProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AddressContract | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: EMPTY_ADDRESS,
  });

  const openCreate = () => {
    setEditing(null);
    setActionError(null);
    setConfirmingDeleteId(null);
    form.reset(EMPTY_ADDRESS);
    setDialogOpen(true);
  };

  const openEdit = (address: AddressContract) => {
    setEditing(address);
    setActionError(null);
    setConfirmingDeleteId(null);
    form.reset({
      firstName: address.firstName,
      lastName: address.lastName,
      phone: address.phone ?? "",
      street: address.street,
      apartment: address.apartment ?? "",
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      isDefault: address.isDefault,
    });
    setDialogOpen(true);
  };

  const onDialogChange = (next: boolean) => {
    setDialogOpen(next);
    if (!next) {
      setActionError(null);
      setEditing(null);
    }
  };

  const onSubmit = async (values: AddressFormValues) => {
    setBusy(true);
    setActionError(null);
    const res = editing
      ? await updateAddress(editing.id, values)
      : await createAddress(values);
    setBusy(false);
    if (res.ok) {
      setDialogOpen(false);
      setEditing(null);
      router.refresh();
    } else {
      setActionError(res.error);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setActionError(null);
    const res = await deleteAddress(id);
    setBusy(false);
    setConfirmingDeleteId(null);
    if (res.ok) {
      router.refresh();
    } else {
      setActionError(res.error);
    }
  };

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MapPin className="size-5" />
          </div>
          <div className="min-w-0">
            <CardTitle>Saved addresses</CardTitle>
            <CardDescription>
              {addresses.length === 0
                ? "No saved addresses yet"
                : `${addresses.length} saved ${addresses.length === 1 ? "address" : "addresses"}`}
            </CardDescription>
          </div>
        </div>
        <CardAction>
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus /> Add address
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        {actionError && (
          <p className="mb-3 text-sm font-medium text-destructive">
            {actionError}
          </p>
        )}

        {addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add a shipping address to reuse it at checkout.
          </p>
        ) : (
          <ul className="space-y-3">
            {addresses.map((address) => (
              <li
                key={address.id}
                className="flex items-start justify-between gap-2 rounded-lg border bg-card p-3 text-sm text-card-foreground shadow-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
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
                    {address.phone && (
                      <p className="mt-1 text-xs">{address.phone}</p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => openEdit(address)}
                  >
                    Edit
                  </Button>
                  {confirmingDeleteId === address.id ? (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        disabled={busy}
                        onClick={() => handleDelete(address.id)}
                      >
                        {busy && <Loader2 className="animate-spin" />} Confirm
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setConfirmingDeleteId(null)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      onClick={() => setConfirmingDeleteId(address.id)}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={onDialogChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit address" : "Add address"}
            </DialogTitle>
            <DialogDescription>
              Saved to your account for fast reuse at checkout.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {actionError && (
                <p className="text-sm font-medium text-destructive">
                  {actionError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First name</FormLabel>
                      <FormControl>
                        <Input autoComplete="given-name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last name</FormLabel>
                      <FormControl>
                        <Input autoComplete="family-name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="sm:col-span-2">
                  <FormField
                    name="street"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Street</FormLabel>
                        <FormControl>
                          <Input autoComplete="address-line1" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  name="apartment"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Apartment</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Optional"
                          autoComplete="address-line2"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input
                          type="tel"
                          placeholder="Optional"
                          autoComplete="tel"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input autoComplete="address-level2" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State / Province</FormLabel>
                      <FormControl>
                        <Input autoComplete="address-level1" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="postalCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Postal code</FormLabel>
                      <FormControl>
                        <Input autoComplete="postal-code" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <FormControl>
                        <Input autoComplete="country-name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                name="isDefault"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <input
                        type="checkbox"
                        checked={field.value}
                        onChange={field.onChange}
                        className="size-4 rounded border-input accent-primary"
                      />
                    </FormControl>
                    <FormLabel className="font-normal text-sm text-muted-foreground">
                      Set as default address
                    </FormLabel>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="animate-spin" />}
                  {editing ? "Save changes" : "Add address"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}



