from app.services.tools import (
    ProductSearchParams,
)

PRODUCT_SEARCH_PROMPT = """
Extract product catalog search parameters from the user's request.

These parameters are HARD FILTERS used to query the product catalog.

Fields:

query:
- The product/category/search phrase.
- Examples:
  "laptop"
  "wireless headphones"
  "running shoes"

min_price:
- Minimum price if explicitly requested.
- Use the actual numeric currency amount.

max_price:
- Maximum price if explicitly requested.
- Use the actual numeric currency amount.

min_rating:
- Minimum PRODUCT RATING.
- Ratings are on a 0 to 5 STAR SCALE.
- Therefore this value MUST always be between 0 and 5.
- "4 stars or higher" -> 4
- "rating above 4" -> 4
- "at least 4.5 stars" -> 4.5
- "highly rated" -> do NOT invent a numeric rating unless
  the user explicitly gives a rating threshold.
- NEVER convert ratings to percentages.
- NEVER return 100, 90, 80, etc. for min_rating.

limit:
- Number of products to retrieve.
- Default to 20 if not specified.

Examples:

User:
"laptops under $1000"

Output:
query="laptop"
max_price=1000
min_rating=null

User:
"laptops under $1000 rated above 4 stars"

Output:
query="laptop"
max_price=1000
min_rating=4

User:
"phones with at least 4.5 stars"

Output:
query="phone"
min_rating=4.5

User:
"cheap highly rated laptops"

Output:
query="laptop"
max_price=null
min_rating=null

Do not invent filters that the user did not request.

User request:
"""


def normalize_search_params(
    params: ProductSearchParams,
) -> ProductSearchParams:

    if params.min_rating is not None:
        params.min_rating = min(
            max(params.min_rating, 0),
            5,
        )

    if params.min_price is not None:
        params.min_price = max(
            params.min_price,
            0,
        )

    if params.max_price is not None:
        params.max_price = max(
            params.max_price,
            0,
        )

    params.limit = min(
        max(params.limit, 1),
        50,
    )

    return params