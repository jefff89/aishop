"use server";

import { headers } from "next/headers";
import { post } from "@/utils/fetch";
// import { forbiddenOriginResponse, isOriginAllowed } from "@/utils/csrf";

export async function signout() {
  const requestHeaders = await headers();

  const origin = requestHeaders.get("origin");

  // if (!isOriginAllowed(origin)) {
  //   return forbiddenOriginResponse();
  // }

  return post("/auth/signout", {}, requestHeaders);
}
