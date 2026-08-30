// lib/auth/verify-token.ts
import "server-only";
import { jwtVerify } from "jose";

const secretValue = process.env.JWT_SECRET;
if (!secretValue) {
  throw new Error("JWT_SECRET environment variable is not set");
}
const secret = new TextEncoder().encode(secretValue);

export async function verifyToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}
