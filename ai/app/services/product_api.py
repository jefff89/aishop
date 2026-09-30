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