"use client";

import { useRef, useState } from "react";
import type { CatalogProductCard } from "@shared/contract";
import { ImagePlus, LoaderCircle, Search, X } from "lucide-react";
import ProductCard from "@/components/catalog/ProductCard";
import { Button } from "@/components/ui/button";

type VisualSearchResponse = {
  count: number;
  matches: CatalogProductCard[];
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function VisualSearch() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [results, setResults] = useState<CatalogProductCard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function selectFile(nextFile?: File) {
    setError(null);
    setResults([]);

    if (!nextFile) return;

    if (!ACCEPTED_TYPES.includes(nextFile.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      return;
    }

    if (nextFile.size > MAX_FILE_SIZE) {
      setError("The image must be 10 MB or smaller.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  }

  function clearSelection() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setFile(null);
    setPreviewUrl(null);
    setResults([]);
    setError(null);

    if (inputRef.current) inputRef.current.value = "";
  }

  async function searchByImage() {
    if (!file) {
      setError("Choose an image first.");
      return;
    }

    setLoading(true);
    setError(null);
    setResults([]);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"}/ai/visual-search`,
        {
          method: "POST",
          body: formData,
        },
      );

      if (!response.ok) {
        throw new Error("Visual search failed. Please try again.");
      }

      const data = (await response.json()) as VisualSearchResponse;
      setResults(data.matches);
    } catch {
      setError("Couldn't search this image. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-label="Visual product search"
      className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
    >
      <div>
        <h2 className="text-lg font-semibold text-zinc-900">
          Find products by image
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Upload a photo to discover visually similar products.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Choose an image for visual search"
        onChange={(event) => selectFile(event.target.files?.[0])}
      />

      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        {previewUrl ? (
          <div className="relative">
            <img
              src={previewUrl}
              alt="Selected image preview"
              className="h-32 w-32 rounded-lg border border-zinc-200 object-contain"
            />
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Remove selected image"
              className="absolute -right-2 -top-2 rounded-full border bg-white p-1 shadow-sm"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-zinc-400">
            <ImagePlus size={32} aria-hidden="true" />
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
          >
            <ImagePlus data-icon="inline-start" />
            Choose image
          </Button>

          <Button
            type="button"
            onClick={searchByImage}
            disabled={!file || loading}
          >
            {loading ? (
              <LoaderCircle data-icon="inline-start" className="animate-spin" />
            ) : (
              <Search data-icon="inline-start" />
            )}
            {loading ? "Searching…" : "Find similar products"}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {!loading && results.length > 0 && (
        <div className="flex flex-col gap-4 border-t border-zinc-100 pt-4">
          <h3 className="font-semibold text-zinc-900">
            Visually similar products ({results.length})
          </h3>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {results.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}

      {!loading && file && results.length === 0 && !error && (
        <p className="text-sm text-zinc-500">
          Select “Find similar products” to search the catalog.
        </p>
      )}
    </section>
  );
}
