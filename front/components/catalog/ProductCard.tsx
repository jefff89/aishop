import type { CatalogProductCard } from "@shared/contract";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import AddToCartButton from "@/components/cart/AddToCartButton";

// Render the price once via a shared formatter (avoids re-allocating Intl per card).
const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Reserve image dimensions to avoid layout shift (CLS) while the lazy image loads.
const IMAGE_WIDTH = 400;
const IMAGE_HEIGHT = 400;

/**
 * A lean catalog card: image (via SafeImage), name, formatted price, and an
 * optional rating + reviewCount line.
 *
 * The image and the name are links to `/products/[slug]` — the one place that
 * turns a card into a product page — while the card's own add-to-cart control
 * keeps working in place.
 *
 * Untrusted card fields (`primaryImageUrl`, `name`) are rendered safely: images
 * only through SafeImage (rejects non-https/javascript:/blob: schemes, handles
 * null), and all text only as escaped JSX children (no raw-HTML injection sink).
 *
 * `h-full` lets the card fill whatever box its parent provides. In the feed
 * rails the fixed-width row item stretches to the tallest card, so every card in
 * a rail ends up the same size regardless of how many lines its name wraps to or
 * whether it carries a rating; the `mt-auto` on the action row keeps the
 * add-to-cart control pinned to the bottom so the shorter cards still read as
 * complete. Where the parent has no definite height (an auto-height grid cell)
 * `h-full` simply resolves to the content height, so nothing else changes.
 */
export default function ProductCard({
  product,
}: {
  product: CatalogProductCard;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm transition duration-200 hover:border-brand-cyan/40 hover:shadow-md motion-safe:hover:-translate-y-0.5">
      {/* Image and name both link to the product page; the accessible name of
          the image link comes from the img's alt. The add-to-cart control stays
          OUTSIDE the links so no interactive element is nested in another. */}
      <Link
        href={`/products/${product.slug}`}
        className="block aspect-square overflow-hidden bg-zinc-100"
      >
        <SafeImage
          src={product.primaryImageUrl}
          alt={product.name}
          loading="lazy"
          width={IMAGE_WIDTH}
          height={IMAGE_HEIGHT}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 text-sm font-medium text-zinc-900">
          <Link
            href={`/products/${product.slug}`}
            className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-zinc-400"
          >
            {product.name}
          </Link>
        </h3>
        <p className="text-base font-semibold text-zinc-900">
          {priceFormatter.format(product.price)}
        </p>
        {product.rating != null && (
          <p
            data-testid="product-rating"
            className="text-xs text-zinc-500"
            aria-label={`Rated ${product.rating} out of 5`}
          >
            <span aria-hidden="true">★</span> {product.rating.toFixed(1)}
            {product.reviewCount != null && (
              <span className="text-zinc-400"> ({product.reviewCount})</span>
            )}
          </p>
        )}
        <div className="mt-auto pt-2">
          <AddToCartButton productId={product.id} />
        </div>
      </div>
    </article>
  );
}
