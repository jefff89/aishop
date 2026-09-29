"use server";

import { headers } from "next/headers";
import type { AccountProfileContract } from "@shared/contract";
import { patch } from "@/utils/fetch";
import { isOriginAllowed } from "@/utils/csrf";
import { fetchUserFromRequest } from "@/data/getSignedInUserId";
import { getDashboardSummary } from "@/data/dashboard/dashboard";
import {
  updateProfileSchema,
  type UpdateProfileFormValues,
} from "@/schema/schema";

/**
 * Profile server actions.
 *
 * Like signin/cart, these run on the Next server so the httpOnly
 * `Authentication` cookie is forwarded to Nest via `@/utils/fetch` — the JWT is
 * never exposed to client JavaScript.
 */
export type ProfileActionResult =
  | { ok: true; status: number }
  | { ok: false; status: number; error: string };

/**
 * Save the signed-in shopper's personal details (name, email, avatar).
 *
 * A Server Action is a public endpoint, so the session is re-established here
 * (whoami) rather than trusting the page that rendered the form — the PATCH
 * additionally targets that id, and Nest's JwtAuthGuard + owner check (404 on
 * mismatch) are the final gate.
 */
export async function updateProfile(
  data: UpdateProfileFormValues,
): Promise<ProfileActionResult> {
  // Validate the incoming form data. Return instead of throwing: a thrown error
  // would surface as an unhandled rejection in RHF's submit handler.
  const parsed = updateProfileSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error:
        parsed.error.issues[0]?.message ?? "Invalid profile details. Please try again.",
    };
  }

  // CSRF / Origin check (same allowlist the auth and cart mutations use).
  const requestHeaders = await headers();
  if (!isOriginAllowed(requestHeaders)) {
    return { ok: false, status: 403, error: "Forbidden origin" };
  }

  const me = await fetchUserFromRequest();
  if (!me) {
    return {
      ok: false,
      status: 401,
      error: "Please sign in to update your profile.",
    };
  }

  try {
    const res = await patch(`auth/${encodeURIComponent(me.id)}`, {
      email: parsed.data.email,
      // Blank means "no name": persist NULL rather than an empty string.
      firstName: parsed.data.firstName || null,
      lastName: parsed.data.lastName || null,
      avatarUrl: parsed.data.avatarUrl,
    });

    if (!res.ok) {
      if (res.status === 401) {
        return {
          ok: false,
          status: 401,
          error: "Please sign in to update your profile.",
        };
      }
      if (res.status === 409) {
        return {
          ok: false,
          status: 409,
          error: "That email address is already in use.",
        };
      }
      if (res.status === 400) {
        return {
          ok: false,
          status: 400,
          error: "Some profile details were rejected. Please check the form.",
        };
      }
      return {
        ok: false,
        status: res.status,
        error: "Could not save your profile. Please try again.",
      };
    }

    // Always return a plain object from a Server Action.
    return { ok: true, status: res.status };
  } catch (error) {
    console.error("[profile] updateProfile failed:", error);
    return {
      ok: false,
      status: 500,
      error: "Unexpected error saving your profile. Please try again later.",
    };
  }
}

/**
 * The signed-in shopper's identity, for surfaces that only need the header
 * essentials (first/last name, email, avatar) — the header avatar menu.
 *
 * The JWT payload carries the user id and nothing else (see
 * back/src/users/auth/strategies/jwt.strategy.ts), so the name and photo have
 * to be read from the account. This reuses the dashboard aggregate rather than
 * adding a read endpoint, the same trade-off /profile already documents: one
 * round trip, and the cart/orders slices ride along unused.
 *
 * Returns null when nobody is signed in (401) or the read fails, which lets the
 * caller fall back to the plain signed-in header instead of rendering a
 * half-built menu.
 */
export async function getAccountProfile(): Promise<AccountProfileContract | null> {
  const result = await getDashboardSummary();

  return result.ok ? result.data.profile : null;
}