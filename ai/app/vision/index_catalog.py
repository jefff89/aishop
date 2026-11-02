# It will:
# 1. Fetch the catalog from NestJS.
# 2. Download and embed each product's primary image.
# 3. Store the image embedding in the product_images Chroma collection.
# 4. Continue if an individual image fails.
# 5. Print a summary when indexing finishes.


import asyncio

from app.services.product_api import get_visual_index_catalog
from app.vision.ingest import index_product_image


async def main() -> None:
    products = await get_visual_index_catalog()

    total = len(products)
    succeeded = 0
    failed = 0

    print(f"Found {total} products to index.")

    for index, product in enumerate(products, start=1):
        product_id = str(product["id"])
        image_url = str(product["primaryImageUrl"])

        try:
            await asyncio.to_thread(
                index_product_image,
                product_id,
                image_url,
                True,
            )
            succeeded += 1
            print(f"[{index}/{total}] Indexed product {product_id}")

        except Exception as error:
            failed += 1
            print(
                f"[{index}/{total}] Failed product {product_id}: {error}"
            )

    print("\nVisual indexing complete.")
    print(f"Successful: {succeeded}")
    print(f"Failed: {failed}")
    print(f"Total: {total}")


if __name__ == "__main__":
    asyncio.run(main())

# uv run python -m app.vision.index_catalog