"use server";

import { headers } from "next/headers";
import { post } from "@/utils/fetch";
import { forbiddenOriginResponse, isOriginAllowed } from "@/utils/csrf";
import { SignInFormValues, signInSchema } from "@/schema/schema";
import { setCookieFromResponse } from "@/components/auth/cookieSet";

export async function signin(data: SignInFormValues) {
  const parsedData = signInSchema.parse(data);

  const requestHeaders = await headers();

  if (!isOriginAllowed(requestHeaders)) {
    return forbiddenOriginResponse();
  }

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
}
