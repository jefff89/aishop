from typing import Literal
from pydantic import BaseModel, Field


class RankingPreferences(BaseModel):
    price: Literal["low", "medium", "high"] = "medium"
    rating: Literal["low", "medium", "high"] = "medium"
    popularity: Literal["low", "medium", "high"] = "medium"
    weight: Literal["low", "medium", "high"] = "low"
    performance: Literal["low", "medium", "high"] = "medium"


async def extract_ranking_preferences(
    user_request: str,
    ) -> RankingPreferences:

     prompt = f"""
Extract the user's product ranking preferences.

Do NOT extract hard filters such as:
- maximum price
- minimum price
- minimum rating
- category

Those are handled separately by catalog search.

Extract only preferences that should influence
which valid products are ranked higher.

User request:
{user_request}

Interpret:
- cheap / affordable → price = high
- expensive / premium → price = low
- best rated → rating = high
- highly rated → rating = high
- popular → popularity = high
- lightweight → weight = high
- powerful / performance → performance = high

Return structured data.
"""
     return await ranking_preferences_llm.ainvoke(prompt)


PREFERENCE_WEIGHTS = {
    "low": 0.10,
    "medium": 0.20,
    "high": 0.40,
}

def calculate_weights(
    preferences: RankingPreferences,
) -> dict[str, float]:

    raw = {
        "price": PREFERENCE_WEIGHTS[preferences.price],
        "rating": PREFERENCE_WEIGHTS[preferences.rating],
        "popularity": PREFERENCE_WEIGHTS[preferences.popularity],
        "weight": PREFERENCE_WEIGHTS[preferences.weight],
        "performance": PREFERENCE_WEIGHTS[preferences.performance],
    }

    total = sum(raw.values())

    return {
        key: value / total
        for key, value in raw.items()
    }