#  "What does the user care about?"
#               ↓
#     RankingPreferences

# this file does: LLM preference extraction

from typing import Literal

from pydantic import BaseModel

from app.services.llm import llm


class RankingPreferences(BaseModel):
    price: Literal["low", "medium", "high"] = "medium"
    rating: Literal["low", "medium", "high"] = "medium"
    popularity: Literal["low", "medium", "high"] = "medium"
    weight: Literal["low", "medium", "high"] = "low"
    performance: Literal["low", "medium", "high"] = "medium"


ranking_preferences_llm = llm.with_structured_output(
    RankingPreferences
)


async def extract_ranking_preferences(
    user_request: str,
) -> RankingPreferences:

    prompt = f"""
Extract soft product-ranking preferences from the user's
shopping request.

These preferences will be used by a deterministic ranking system.

IMPORTANT:

Do NOT extract hard filters.

Hard filters include:
- maximum price
- minimum price
- category
- brand
- minimum rating
- stock requirements

Those are handled separately by the product catalog.

Only extract preferences that should influence the ordering
of products that already satisfy the user's hard requirements.

Interpret:

cheap / affordable / inexpensive
    -> price = high

expensive / premium
    -> price = low

best rated / highly rated
    -> rating = high

popular / bestselling
    -> popularity = high

lightweight / easy to carry
    -> weight = high

powerful / good for programming / good performance
    -> performance = high

    programming / coding / software development
    -> performance = high

gaming / video editing / 3D rendering
    -> performance = high

office work / browsing / basic tasks
    -> performance = medium

If the user does not mention price, use medium.

If the user does not mention rating, use medium.

If the user does not mention popularity, use medium.

If the user does not mention weight, use low.

If the user does not mention performance, use medium.

User request:
{user_request}
"""

    return await ranking_preferences_llm.ainvoke(prompt)