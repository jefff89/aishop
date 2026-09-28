"use server";

import { get } from "@/utils/fetch";
import {
  DashboardSummarySchema,
  type DashboardSummaryContract,
} from "@shared/contract";

/**
 * Result of loading the customer dashboard aggregate.
 *
 * Scoped to the authenticated user whose `Authentication` httpOnly cookie is
 * forwarded via `@/utils/fetch`.
 */
export type DashboardSummaryResult =
  | { ok: true; data: DashboardSummaryContract }
  | { ok: false; status: number; error: string };

/**
 * Fetch the authenticated customer's full dashboard snapshot in a single
 * aggregate read.
 *
 * Runs on the Next.js server so the JWT cookie is forwarded directly without
 * exposing credentials to client JavaScript.
 */
export async function getDashboardSummary(): Promise<DashboardSummaryResult> {
  try {
    const res = await get("dashboard/summary");

    if (!res.ok) {
      if (res.status === 401) {
        return {
          ok: false,
          status: 401,
          error: "Please sign in to view your account dashboard.",
        };
      }
      return {
        ok: false,
        status: res.status,
        error: "Unable to load dashboard summary. Please try again later.",
      };
    }

    const payload = await res.json();
    const data = DashboardSummarySchema.parse(payload);
    return { ok: true, data };
  } catch (error) {
    console.error("[dashboard] getDashboardSummary failed:", error);
    return {
      ok: false,
      status: 500,
      error: "Unexpected error loading your dashboard. Please try again later.",
    };
  }
}
