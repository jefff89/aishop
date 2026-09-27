import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProductDetail } from "@/data/product/product";
import ProductDetailView from "@/components/product/ProductDetailView";

/**
 * /products/[slug] — the product page.
 *
 * Server component: the product is fetched server-side through the `@/utils/fetch`
 * seam (httpOnly cookie forwarded, egress validated against the frozen
 * ProductDetail contract) and handed to the view as a plain object, so the page
 * renders complete on first paint — no loading state, no client fetch on mount.
 *
 * `notFound()` for an unknown / inactive / price-less slug renders the segment's
 * `not-found.tsx` with a real 404 status.
 */
export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductDetail(slug);

  if (!product) {
    return { title: "Product not found" };
  }

  return {
    title: product.name,
    description:
      product.description ?? `Shop ${product.name} and add it to your cart.`,
  };
}

export default async function ProductPage({
  params,
}: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProductDetail(slug);

  if (!product) {
    notFound();
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <ProductDetailView product={product} />
    </main>
  );
}
