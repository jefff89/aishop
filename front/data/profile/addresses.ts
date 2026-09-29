"use server";

import { headers } from "next/headers";
import { del, patch, post } from "@/utils/fetch";
import { isOriginAllowed } from "@/utils/csrf";
import { AddressSchema, type AddressContract } from "@shared/contract";
import { addressFormSchema, type AddressFormValues } from "@/schema/schema";

/**
 * Address book server actions. Same conventions as the cart actions: origin
 * allowlist on every mutation, zod re-validation at the action boundary, and
 * responses parsed against the frozen `AddressSchema` before crossing to the
 * client. Ownership itself is enforced by Nest (JWT + owner-scoped queries).
 */
export type AddressActionResult =
  | { ok: true; address: AddressContract | null } // null on delete
  | { ok: false; status: number; error: string };

async function mutationGuard(): Promise<AddressActionResult | null> {
  const requestHeaders = await headers();
  if (!isOriginAllowed(requestHeaders)) {
    // Inlined so `ok` stays the literal `false` the union requires.
    return { ok: false, status: 403, error: "Forbidden origin" };
  }
  return null;
}

/** Blanks for a new address, also used to reset the dialog form. */
function toBody(values: AddressFormValues) {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    // Blank optional fields become null so the nullable columns stay clean.
    phone: values.phone || null,
    street: values.street,
    apartment: values.apartment || null,
    city: values.city,
    state: values.state,
    postalCode: values.postalCode,
    country: values.country,
    isDefault: values.isDefault,
  };
}

async function toErrorResult(res: Response): Promise<AddressActionResult> {
  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      error: "Please sign in to manage your addresses.",
    };
  }
  if (res.status === 400) {
    return {
      ok: false,
      status: 400,
      error: "Some address details were rejected. Please check the form.",
    };
  }
  return {
    ok: false,
    status: res.status,
    error: "Address request failed. Please try again.",
  };
}

/** Save a new address for the signed-in shopper. */
export async function createAddress(
  data: AddressFormValues,
): Promise<AddressActionResult> {
  const parsed = addressFormSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid address details.",
    };
  }

  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await post("addresses", toBody(parsed.data));
    if (!res.ok) return await toErrorResult(res);
    return { ok: true, address: AddressSchema.parse(await res.json()) };
  } catch (error) {
    console.error("[profile] createAddress failed:", error);
    return { ok: false, status: 500, error: "Could not save the address." };
  }
}

/** Update an address the caller owns (Nest 404s on anyone else's id). */
export async function updateAddress(
  id: string,
  data: AddressFormValues,
): Promise<AddressActionResult> {
  const parsed = addressFormSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid address details.",
    };
  }

  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await patch(
      `addresses/${encodeURIComponent(id)}`,
      toBody(parsed.data),
    );
    if (!res.ok) return await toErrorResult(res);
    return { ok: true, address: AddressSchema.parse(await res.json()) };
  } catch (error) {
    console.error("[profile] updateAddress failed:", error);
    return { ok: false, status: 500, error: "Could not update the address." };
  }
}

/** Remove an address the caller owns. */
export async function deleteAddress(
  id: string,
): Promise<AddressActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;

  try {
    const res = await del(`addresses/${encodeURIComponent(id)}`);
    if (!res.ok) return await toErrorResult(res);
    return { ok: true, address: null };
  } catch (error) {
    console.error("[profile] deleteAddress failed:", error);
    return { ok: false, status: 500, error: "Could not remove the address." };
  }
}