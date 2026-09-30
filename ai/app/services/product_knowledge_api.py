import os

import httpx


# See product_api.py — overridable host for the Nest API (Docker: http://back:3002).
NESTJS_API_URL = os.getenv("NESTJS_API_URL", "http://localhost:3002")


async def fetch_product_knowledge() -> list[dict]:
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{NESTJS_API_URL}/products/knowledge"
        )

    response.raise_for_status()

    return response.json()