import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ProductDetail } from "@shared/contract";
import SafeImage from "@/components/SafeImage";
import ProductPurchasePanel from "@/components/product/ProductPurchasePanel";

// Reserve image dimensions to avoid layout shift (CLS) — the detail hero is the
// same square well the card uses, just rendered larger.
const IMAGE_WIDTH = 800;
const IMAGE_HEIGHT = 800;

/**
 * Render one untrusted attribute value as TEXT.
 *
 * `attributes` is a free-form jsonb column, so a value may be a string, number,
 * boolean, or a nested object/array. Everything is stringified and rendered as
 * escaped JSX children — never as raw HTML — so a hostile attribute value can
 * neither inject markup nor crash the render.
 */
function formatAttributeValue(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "—";
  }
}

/** "weight_grams" / "care-instructions" -> "Weight grams" / "Care instructions". */
function humanizeKey(key: string): string {
  const spaced = key.replace(/[_-]+/g, " ").trim();
  return spaced.length > 0
    ? spaced.charAt(0).toUpperCase() + spaced.slice(1)
    : key;
}

/**
 * The product-detail surface (static shell).
 *
 * A server component: it renders the untrusted product fields via SafeImage /
 * escaped JSX only, and defers every interactive concern (variant choice,
 * quantity, add-to-cart) to the client `ProductPurchasePanel`, so the page ships
 * minimal JS.
 */
export default function ProductDetailView({
  product,
}: {
  product: ProductDetail;
}) {
  const attributes = Object.entries(product.attributes ?? {});

  return (
    <article className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-zinc-500 transition-colors hover:text-zinc-900"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to catalog
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
          <SafeImage
            src={product.primaryImageUrl}
            alt={product.name}
            width={IMAGE_WIDTH}
            height={IMAGE_HEIGHT}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex flex-col gap-4">
          {product.category && (
            <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">
              {product.category.name}
            </p>
          )}

          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            {product.name}
          </h1>

          {product.rating != null && (
            <p
              data-testid="product-rating"
              className="text-sm text-zinc-500"
              aria-label={`Rated ${product.rating} out of 5`}
            >
              <span aria-hidden="true">★</span> {product.rating.toFixed(1)}
              {product.reviewCount != null && (
                <span className="text-zinc-400">
                  {" "}
                  ({product.reviewCount} reviews)
                </span>
              )}
            </p>
          )}

          <p className="text-sm leading-relaxed text-zinc-600">
            {product.description ??
              "No description has been added for this product yet."}
          </p>

          {attributes.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
              {attributes.map(([key, value]) => (
                <div key={key} className="min-w-0">
                  <dt className="text-xs text-zinc-500">{humanizeKey(key)}</dt>
                  <dd className="break-words text-zinc-900">
                    {formatAttributeValue(value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <ProductPurchasePanel product={product} />
        </div>
      </div>
    </article>
  );
}
