"use server";

import { headers } from "next/headers";
import { post } from "@/utils/fetch";
import { forbiddenOriginResponse, isOriginAllowed } from "@/utils/csrf";
import { SignInFormValues, signInSchema } from "@/schema/schema";
import { setCookieFromResponse } from "@/components/auth/cookieSet";

export async function signin(data: SignInFormValues) {
  // Validate the incoming form data
  const parsedData = signInSchema.parse(data);

  // CSRF / Origin check
  const requestHeaders = await headers();

  if (!isOriginAllowed(requestHeaders)) {
    return forbiddenOriginResponse();
  }

  try {
    const response = await post("auth/signin", parsedData);

    if (!response.ok) {
      return {
        success: false,
        error: await response.text(),
      };
    }

    const setCookie =
      response.headers.get("set-cookie") || response.headers.get("Set-Cookie");

    if (setCookie) {
      await setCookieFromResponse(setCookie);
    }
    // IMPORTANT:
    // Always return a plain object from a Server Action.
    return { ok: true, status: response.status };
  } catch (error) {
    console.error("[auth] signin failed:", error);
    return { ok: false, status: 500, error: "Internal server error" };
  }
}
