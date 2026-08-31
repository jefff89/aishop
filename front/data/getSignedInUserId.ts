"use server";

import { get } from "@/utils/fetch";

// export const WHOAMI_QUERY_KEY = ["auth", "whoami"] as const;

export async function fetchUserFromRequest(): Promise<{ id: string } | null> {
  try {
    const res = await get("auth/whoami");

    if (!res.ok) {
      return null;
    }

    const user = (await res.json()) as { id?: unknown };

    return typeof user.id === "string" ? { id: user.id } : null;
  } catch (err) {
    console.error("[auth] whoami lookup failed:", err);
    return null;
  }
}
