import {
  CatalogProductCardPageSchema,
  type CatalogProductCardPage,
} from "@shared/contract";
import { clientFetch } from "@/utils/client-fetch";

export async function fetchCatalogPageImpl(args: {
  cursor?: string | null;
  limit?: number;
}): Promise<CatalogProductCardPage> {
  const qs = new URLSearchParams();
  if (args.cursor) qs.set("cursor", args.cursor);
  if (args.limit != null) qs.set("limit", String(args.limit));
  const res = await clientFetch(`products?${qs}`);
  if (!res.ok) throw new Error(`catalog fetch failed: ${res.status}`);
  return CatalogProductCardPageSchema.parse(await res.json());
}

export async function fetchCatalogPage(args: {
  cursor?: string | null;
  limit?: number;
}): Promise<CatalogProductCardPage> {
  return fetchCatalogPageImpl(args);
}
