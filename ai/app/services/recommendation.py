#  "What does the user care about?"
#               ↓
#     RankingPreferences

# this file does: LLM preference extraction

from typing import Literal

from pydantic import BaseModel, Field

from app.services.llm import llm


PreferenceDirection = Literal[
    "prefer_low",
    "prefer_high",
    "prefer_value",
]


class AttributePreference(BaseModel):
    """
    A soft preference for a product attribute.

    Examples:

    lightweight
        -> attribute="weight", direction="prefer_low"

    high refresh rate
        -> attribute="refresh_rate", direction="prefer_high"

    water resistant
        -> attribute="water_resistant", direction="prefer_value",
           value="yes"
    """

    attribute: str
    direction: PreferenceDirection
    value: str | None = None


class RankingPreferences(BaseModel):
    """
    Soft preferences used by the deterministic ranking system.

    These are NOT hard filters.

    Hard filters such as:
        - maximum price
        - minimum rating
        - brand
        - category
        - stock

    are handled by the product catalog search.
    """

    price: Literal["low", "medium", "high"] = "medium"
    rating: Literal["low", "medium", "high"] = "medium"
    popularity: Literal["low", "medium", "high"] = "medium"

    attributes: list[AttributePreference] = Field(default_factory=list)


ranking_preferences_llm = llm.with_structured_output(
    RankingPreferences
)


async def extract_ranking_preferences(
    user_request: str,
) -> RankingPreferences:

    prompt = f"""
Extract SOFT product-ranking preferences from the user's
shopping request.

These preferences are NOT hard filters.

Return preferences that should affect how matching products
are ORDERED.

PRICE:

"cheap"
"cheap product"
"affordable"
"inexpensive"
"budget"
"low cost"

=> price = "high"

"premium"
"luxury"
"expensive"
"high-end"

=> price = "low"

If the user does not express a price preference:

=> price = "medium"


RATING:

"best rated"
"highly rated"
"excellent reviews"

=> rating = "high"

If no rating preference:

=> rating = "medium"


POPULARITY:

"popular"
"bestselling"
"widely popular"

=> popularity = "high"

If no popularity preference:

=> popularity = "medium"


ATTRIBUTE PREFERENCES:

"lightweight"
=> attribute="weight"
   direction="prefer_low"

"large storage"
=> attribute="storage"
   direction="prefer_high"

"high refresh rate"
=> attribute="refresh_rate"
   direction="prefer_high"

"water resistant"
=> attribute="water_resistant"
   direction="prefer_value"
   value="yes"

"noise cancelling"
=> attribute="noise_cancellation"
   direction="prefer_value"
   value="yes"


IMPORTANT:

Do not create hard filters.

For example:

"laptop under $1000"

does NOT mean:

price = "high"

because "$1000" is a hard catalog filter.

However:

"cheap laptop"

DOES mean:

price = "high"


Do not invent arbitrary product attributes.

User request:
{user_request}
"""

    return await ranking_preferences_llm.ainvoke(prompt)