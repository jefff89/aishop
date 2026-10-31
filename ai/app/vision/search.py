# This module will:
# 1. Accept an uploaded image.
# 2. Generate its normalized OpenCLIP embedding.
# 3. Search the product_images Chroma collection using cosine similarity.
# 4. Return the closest matching product IDs, image URLs, and similarity distances.

from app.vision.embeddings import image_embedding
from app.vision.vectorstore import get_image_collection


def search_product_images(
    image_bytes: bytes,
    limit: int = 10,
) -> list[dict]:
    """
    Find product images visually similar to an uploaded image.
    """
    if limit < 1 or limit > 50:
        raise ValueError("Limit must be between 1 and 50.")

    query_embedding = image_embedding(image_bytes)

    collection = get_image_collection()

    if collection.count() == 0:
        return []

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(limit, collection.count()),
        include=["metadatas", "distances"],
    )

    matches = []

    ids = results.get("ids", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]

    for image_id, metadata, distance in zip(ids, metadatas, distances):
        matches.append({
            "image_id": image_id,
            "product_id": metadata["product_id"],
            "image_url": metadata["image_url"],
            "is_primary": metadata.get("is_primary", False),
            "distance": distance,
        })

    return matches