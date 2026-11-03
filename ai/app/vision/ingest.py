# This file will:
# 1. Receive product IDs and image URLs.
# 2. Download catalog images.
# 3. Generate OpenCLIP embeddings.
# 4. Store them in product_images.
# 5. Use stable IDs so rerunning ingestion updates existing records instead of creating duplicates.


import hashlib

import httpx

from app.vision.embeddings import image_embedding
from app.vision.vectorstore import get_image_collection


IMAGE_TIMEOUT = 15.0
MAX_IMAGE_BYTES = 10 * 1024 * 1024


def create_image_id(product_id: str, image_url: str) -> str:
    """
    Generate a stable ID for a product image.

    The same product and URL always produce the same ID.
    """
    value = f"{product_id}:{image_url}"

    return hashlib.sha256(value.encode("utf-8")).hexdigest()



def index_product_image(
    product_id: str,
    image_url: str,
    is_primary: bool = False,
) -> None:
    """
    Download a product image, generate its embedding,
    and store the current image in product_images.

    Re-indexing the same product replaces its previous image
    records, even when the image URL changes.
    """
    if not product_id or not image_url:
        raise ValueError("Product ID and image URL are required.")

    with httpx.Client(
        timeout=IMAGE_TIMEOUT,
        follow_redirects=True,
    ) as client:
        response = client.get(image_url)
        response.raise_for_status()

        content_type = response.headers.get("content-type", "")
        if not content_type.lower().startswith("image/"):
            raise ValueError("The URL did not return an image.")

        if len(response.content) > MAX_IMAGE_BYTES:
            raise ValueError("Product image exceeds the 10 MB limit.")

        image_bytes = response.content

    embedding = image_embedding(image_bytes)
    collection = get_image_collection()
    image_id = create_image_id(product_id, image_url)

    # Remove stale records for this product, including records
    # associated with its previous image URL.
    collection.delete(
        where={"product_id": str(product_id)}
    )

    collection.upsert(
        ids=[image_id],
        embeddings=[embedding],
        metadatas=[
            {
                "product_id": str(product_id),
                "image_url": image_url,
                "is_primary": is_primary,
            }
        ],
    )


# Why upsert instead of add?
# This is important for catalog indexing.

# Suppose we run the indexing job three times for the same product image.
# - add() could fail because the ID already exists.
# - upsert() updates the existing record instead.
# That makes the indexing process safe to repeat.