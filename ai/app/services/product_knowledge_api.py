import httpx


NESTJS_API_URL = "http://localhost:3002"


async def fetch_product_knowledge() -> list[dict]:
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{NESTJS_API_URL}/products/knowledge"
        )

    response.raise_for_status()

    return response.json()