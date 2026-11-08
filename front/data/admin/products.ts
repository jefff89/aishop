"use server";

import { headers } from "next/headers";
import { del, patch, post } from "@/utils/fetch";
import { isOriginAllowed } from "@/utils/csrf";
import { productFormSchema, type ProductFormValues } from "@/schema/schema";

export type ProductActionResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

async function mutationGuard(): Promise<ProductActionResult | null> {
  const requestHeaders = await headers();
  if (!isOriginAllowed(requestHeaders)) {
    return { ok: false, status: 403, error: "Forbidden origin" };
  }
  return null;
}

function toBody(values: ProductFormValues) {
  let attributes: Record<string, unknown> | undefined;
  if (values.attributesText) {
    try {
      attributes = JSON.parse(values.attributesText);
    } catch {
      attributes = undefined;
    }
  }
  const tagIds = values.tagIds
    ? values.tagIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  return {
    name: values.name,
    slug: values.slug,
    description: values.description || undefined,
    basePrice: values.basePrice ? Number(values.basePrice) : undefined,
    isActive: values.isActive,
    categoryId: values.categoryId,
    primaryImageUrl: values.primaryImageUrl || null,
    tagIds: tagIds.length ? tagIds : undefined,
    attributes,
  };
}

async function toErrorResult(res: Response): Promise<ProductActionResult> {
  if (res.status === 401) {
    return { ok: false, status: 401, error: "Please sign in as admin." };
  }
  if (res.status === 403) {
    return { ok: false, status: 403, error: "Admin access required." };
  }
  if (res.status === 400) {
    return { ok: false, status: 400, error: "Product details were rejected." };
  }
  if (res.status === 404) {
    return { ok: false, status: 404, error: "Product not found." };
  }
  return { ok: false, status: res.status, error: "Product request failed." };
}

export async function createProduct(
  data: ProductFormValues,
): Promise<ProductActionResult> {
  const parsed = productFormSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid product details.",
    };
  }
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;
  try {
    const res = await post("products", toBody(parsed.data));
    if (!res.ok) return await toErrorResult(res);
    return { ok: true };
  } catch (error) {
    console.error("[admin] createProduct failed:", error);
    return { ok: false, status: 500, error: "Could not create product." };
  }
}

export async function updateProduct(
  id: string,
  data: ProductFormValues,
): Promise<ProductActionResult> {
  const parsed = productFormSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid product details.",
    };
  }
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;
  try {
    const res = await patch(`products/${encodeURIComponent(id)}`, toBody(parsed.data));
    if (!res.ok) return await toErrorResult(res);
    return { ok: true };
  } catch (error) {
    console.error("[admin] updateProduct failed:", error);
    return { ok: false, status: 500, error: "Could not update product." };
  }
}

export async function deleteProduct(id: string): Promise<ProductActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;
  try {
    const res = await del(`products/${encodeURIComponent(id)}`);
    if (!res.ok) return await toErrorResult(res);
    return { ok: true };
  } catch (error) {
    console.error("[admin] deleteProduct failed:", error);
    return { ok: false, status: 500, error: "Could not delete product." };
  }
}

export async function setProductActive(
  id: string,
  isActive: boolean,
): Promise<ProductActionResult> {
  const forbidden = await mutationGuard();
  if (forbidden) return forbidden;
  try {
    const res = await patch(`products/${encodeURIComponent(id)}/status`, { isActive });
    if (!res.ok) return await toErrorResult(res);
    return { ok: true };
  } catch (error) {
    console.error("[admin] setProductActive failed:", error);
    return { ok: false, status: 500, error: "Could not update status." };
  }
}