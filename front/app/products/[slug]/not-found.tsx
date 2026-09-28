import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Segment 404 for /products/[slug]: an unknown, inactive, or price-less product.
 *
 * Kept deliberately small and static (no data access) so it renders instantly
 * and never leaks whether a hidden/inactive product exists.
 */
export default function ProductNotFound() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-4 py-16 text-center">
      <PackageSearch className="size-10 text-zinc-400" aria-hidden="true" />
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
        Product not found
      </h1>
      <p className="text-sm text-zinc-500">
        This product may have been removed or is no longer available.
      </p>
      <Button nativeButton={false} render={<Link href="/" />}>
        Back to the catalog
      </Button>
    </main>
  );
}
