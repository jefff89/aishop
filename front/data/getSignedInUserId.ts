// "use server";

// import { get } from "@/utils/fetch";
// import { getCookieHeader } from "@/components/auth/getCookieHeader";
// export type SignedInUser = {
//   id: string;
// };

// export const WHOAMI_QUERY_KEY = ["auth", "whoami"] as const;

// export async function fetchUserFromRequest(): Promise<SignedInUser | null> {
//   const cookie = await getCookieHeader();

//   try {
//     const res = await get("auth/whoami", cookie);

//     if (!res.ok) {
//       return null;
//     }

//     const user = (await res.json()) as Partial<SignedInUser>;
//     return typeof user.id === "string" ? { id: user.id } : null;
//   } catch (err) {
//     console.error("[auth] whoami lookup failed:", err);
//     return null;
//   }
// }
