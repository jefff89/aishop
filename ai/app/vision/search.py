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
    Find visually similar product images.

    Return at most one match per product, preserving similarity order.
    """
    if limit < 1 or limit > 50:
        raise ValueError("Limit must be between 1 and 50.")

    query_embedding = image_embedding(image_bytes)
    collection = get_image_collection()
    total_images = collection.count()

    if total_images == 0:
        return []

    # Fetch extra candidates because multiple images may belong
    # to the same product.
    candidate_limit = min(max(limit * 5, limit), total_images)

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=candidate_limit,
        include=["metadatas", "distances"],
    )

    matches = []
    seen_product_ids = set()

    ids = results.get("ids", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]

    for image_id, metadata, distance in zip(
        ids, metadatas, distances
    ):
        if not metadata:
            continue

        product_id = metadata.get("product_id")
        if not product_id or product_id in seen_product_ids:
            continue

        seen_product_ids.add(product_id)

        matches.append({
            "image_id": image_id,
            "product_id": product_id,
            "image_url": metadata.get("image_url", ""),
            "is_primary": metadata.get("is_primary", False),
            "distance": distance,
        })

        if len(matches) >= limit:
            break

    return matches
