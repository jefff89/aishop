// components/auth/authenticated.ts — Server Components / layouts, unchanged from where it's called
import "server-only";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth/verify-token";

export default async function authenticated() {
  const token = (await cookies()).get("Authentication")?.value;
  return verifyToken(token);
}
