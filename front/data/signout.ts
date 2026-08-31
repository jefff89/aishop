"use server";

import { cookies, headers } from "next/headers";
import { post } from "@/utils/fetch";
import { forbiddenOriginResponse, isOriginAllowed } from "@/utils/csrf";

export async function signout() {
  const requestHeaders = await headers();

  if (!isOriginAllowed(requestHeaders)) {
    return forbiddenOriginResponse();
  }

  const response = await post("auth/signout", {});

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
    };
  }

  // Delete the cookie from the browser through Next.js.
  const cookieStore = await cookies();
  cookieStore.delete("Authentication");

  return {
    ok: true,
    status: 200,
  };
}
