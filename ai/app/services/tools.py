from pydantic import BaseModel, Field
from langchain_core.tools import tool

from app.services.product_api import (
    search_products as api_search_products,
)

class ProductSearchParams(BaseModel):
    query: str | None = Field(
        default=None,
        description="Product name, type, brand, or keywords.",
    )

    min_price: float | None = Field(
        default=None,
        description="Minimum product price.",
    )

    max_price: float | None = Field(
        default=None,
        description="Maximum product price.",
    )

    min_rating: float | None = Field(
        default=None,
        ge=0,
        le=5,
        description=(
            "Minimum average product rating on a 0-5 scale "
            "(e.g. 4.5 means 4.5 stars). NEVER use 0-100 or a "
            "percentage here — convert '80% positive' to 4.0."
        ),
    )
    limit: int = Field(
        default=10,
        description="Maximum number of products to return.",
    )


@tool(args_schema=ProductSearchParams)
async def search_store_products(
    query: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    min_rating: float | None = None,
    limit: int = 10,
) -> list[dict]:
    """
    Search the store's product catalog.

    Use this tool when the user wants to find products,
    filter products, or get product recommendations
    based on price, rating, or keywords.
    """

    return await api_search_products(
        query=query,
        min_price=min_price,
        max_price=max_price,
        min_rating=min_rating,
        limit=limit,
    )