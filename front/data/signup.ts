"use server";

import { headers } from "next/headers";
import { post } from "@/utils/fetch";
import { isOriginAllowed } from "@/utils/csrf";
import { SignUpFormValues, signUpSchema } from "@/schema/schema";
import { signin } from "@/data/signin";

/**
 * Result of creating an account.
 *
 * `signedIn` reports whether the follow-up sign-in landed a session cookie —
 * the account exists either way, so a refused sign-in is not a failed sign-up.
 */
export type SignUpResult =
  | { ok: true; status: number; signedIn: boolean }
  | { ok: false; status: number; error: string };

/**
 * Creates an account, then signs it in so the shopper lands on the storefront
 * with a session instead of being bounced back to the sign-in popover.
 *
 * Like `signin`, this is a Server Action: reachable by direct POST, so the
 * schema is enforced here too and not only in the form.
 */
export async function signup(data: SignUpFormValues): Promise<SignUpResult> {
  // Validate the incoming form data. Return instead of throwing: a thrown
  // error would surface as an unhandled rejection in the caller's submit
  // handler, which renders nothing for the user.
  const parsed = signUpSchema.safeParse(data);

  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid sign-up details.",
    };
  }

  // CSRF / Origin check
  const requestHeaders = await headers();

  if (!isOriginAllowed(requestHeaders)) {
    // Inlined (not forbiddenOriginResponse()) so `ok` stays the literal `false`
    // required by the SignUpResult discriminated union, exactly like the cart
    // actions do.
    return { ok: false, status: 403, error: "Forbidden origin" };
  }

  try {
    const response = await post("auth/signup", {
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (!response.ok) {
      // 400 => "email in use", 429 => throttled (see UsersController).
      return {
        ok: false,
        status: response.status,
        error: await response.text(),
      };
    }

    // Sign the new account in right away so the shopper doesn't have to type
    // the same credentials twice. This reuses the sign-in action, which also
    // copies the auth server's Set-Cookie onto our own response.
    // A failure here is not a sign-up failure — the account exists — so it is
    // reported as `signedIn: false` instead.
    const session = await signin({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    return {
      ok: true,
      status: response.status,
      signedIn: "ok" in session && session.ok === true,
    };
  } catch (error) {
    console.error("[auth] signup failed:", error);
    return { ok: false, status: 500, error: "Internal server error" };
  }
}
