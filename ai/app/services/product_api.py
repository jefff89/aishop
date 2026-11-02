import os

import httpx


# The Nest API. Overridable so the service works off-localhost — in Docker
# Compose it is reachable as http://back:3002 (see docker-compose.yml).
NESTJS_API_URL = os.getenv("NESTJS_API_URL", "http://localhost:3002")


async def search_products(
    query: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    min_rating: float | None = None,
    limit: int = 10,
) -> list[dict]:

    params = {
        key: value
        for key, value in {
            "query": query,
            "minPrice": min_price,
            "maxPrice": max_price,
            "minRating": min_rating,
            "limit": limit,
        }.items()
        if value is not None
    }

    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{NESTJS_API_URL}/products/search",
            params=params,
        )

    # print("STATUS:", response.status_code)
    # print("URL:", response.url)
    # print("BODY:", response.text)

    response.raise_for_status()

    return response.json()


async def find_product(
    query: str,
) -> list[dict]:
    return await search_products(
        query=query,
        limit=5,
    )



async def get_visual_index_catalog() -> list[dict]:
    """
    Retrieve the catalog fields needed for visual image indexing.

    Expected response:
    [
        {
            "id": "product-id",
            "primaryImageUrl": "https://example.com/product.jpg"
        }
    ]
    """
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.get(
            f"{NESTJS_API_URL}/products/visual-index-catalog",
        )

    response.raise_for_status()

    data = response.json()

    if not isinstance(data, list):
        raise ValueError(
            "Visual index catalog endpoint must return a JSON array."
        )

    return [
        item
        for item in data
        if isinstance(item, dict)
        and item.get("id")
        and item.get("primaryImageUrl")
    ]


    # the Python service isn't querying PostgreSQL directly.
# Python
#   │
#   │ HTTP
#   ▼
# NestJS
#   │
#   │ TypeORM
#   ▼
# PostgreSQL