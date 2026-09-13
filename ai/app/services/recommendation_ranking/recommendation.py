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

PreferenceImportance = Literal[
    "low",
    "medium",
    "high",
]


class AttributePreference(BaseModel):
    """
    A preference over a concrete product attribute.

    Examples:
        weight -> prefer_low
        ram -> prefer_high
        color -> prefer_high, value="black"
    """

    attribute: str
    direction: PreferenceDirection
    importance: PreferenceImportance = "medium"
    value: str | None = None


class SemanticPreference(BaseModel):
    """
    A broad concept that cannot necessarily be mapped directly
    to one product attribute.

    Examples:
        programming suitability
        portability
        gaming performance
        photography
    """

    concept: str
    direction: PreferenceDirection = "prefer_high"
    importance: PreferenceImportance = "medium"


class UniversalPreference(BaseModel):
    """
    Preference for universal product-level fields.

    Examples:
        cheap -> price prefer_low
        expensive -> price prefer_high
        highly rated -> rating prefer_high
        popular -> popularity prefer_high
    """

    direction: Literal["prefer_low", "prefer_high"]
    importance: PreferenceImportance = "medium"


class RankingPreferences(BaseModel):
    """
    Preferences explicitly extracted from the user's request.

    Semantic preferences are still unresolved at this stage.

    None means the user did not express a preference.
    """

    price: UniversalPreference | None = None
    rating: UniversalPreference | None = None
    popularity: UniversalPreference | None = None

    attributes: list[AttributePreference] = Field(
        default_factory=list
    )

    semantic_preferences: list[SemanticPreference] = Field(
        default_factory=list
    )
    
class LLMRankingPreferences(BaseModel):
    attributes: list[AttributePreference] = Field(default_factory=list)
    semantic_preferences: list[SemanticPreference] = Field(default_factory=list)
class ResolvedAttributePreference(BaseModel):
    """
    A semantic preference resolved into an actual product attribute.

    `reason` is useful for debugging/explainability but does not
    participate in ranking.
    """

    source_attribute: str
    attribute: str
    direction: PreferenceDirection
    importance: PreferenceImportance = "medium"
    value: str | None = None
    reason: str | None = None


class ResolvedRankingPreferences(BaseModel):
    """
    Final preferences used by the deterministic ranker.

    Semantic preferences have already been translated into
    concrete catalog attributes.
    """

    price: UniversalPreference | None = None
    rating: UniversalPreference | None = None
    popularity: UniversalPreference | None = None

    attributes: list[ResolvedAttributePreference] = Field(
        default_factory=list
    )


ranking_preferences_llm = llm.with_structured_output(
    LLMRankingPreferences
)

def extract_universal_preferences(
    user_request: str,
) -> dict:
    text = user_request.lower()

    price = None
    rating = None
    popularity = None

    # -----------------------------
    # PRICE
    # -----------------------------

    low_price_terms = [
        "cheap",
        "affordable",
        "inexpensive",
        "budget",
        "low cost",
        "low priced",
        "lowest price",
        "cheapest",
    ]

    high_price_terms = [
        "expensive",
        "premium",
        "luxury",
        "higher priced",
    ]

    if any(term in text for term in low_price_terms):
        price = UniversalPreference(
            direction="prefer_low",
            importance="high",
        )

    elif any(term in text for term in high_price_terms):
        price = UniversalPreference(
            direction="prefer_high",
            importance="medium",
        )

    # -----------------------------
    # RATING
    # -----------------------------

    high_rating_terms = [
        "highly rated",
        "high rated",
        "best rated",
        "top rated",
        "well rated",
        "good ratings",
        "excellent ratings",
        "great ratings",
        "high rating",
        "high review score",
        "excellent reviews",
        "great reviews",
        "well reviewed",
        "best reviews",
    ]

    low_rating_terms = [
        "poorly rated",
        "poorly reviewed",
        "low rated",
        "bad ratings",
        "poor ratings",
        "bad reviews",
        "poor reviews",
        "low review score",
    ]

    if any(term in text for term in high_rating_terms):
        rating = UniversalPreference(
            direction="prefer_high",
            importance="high",
        )

    elif any(term in text for term in low_rating_terms):
        rating = UniversalPreference(
            direction="prefer_low",
            importance="medium",
        )

    # -----------------------------
    # POPULARITY
    # -----------------------------

    high_popularity_terms = [
        "popular",
        "very popular",
        "most popular",
        "widely bought",
        "widely purchased",
        "best selling",
        "bestselling",
        "top selling",
        "popular choice",
        "widely used",
        "many people buy",
        "commonly bought",
        "many reviews",
    ]

    low_popularity_terms = [
        "less popular",
        "not mainstream",
        "niche",
        "uncommon",
        "less widely used",
    ]

    if any(term in text for term in high_popularity_terms):
        popularity = UniversalPreference(
            direction="prefer_high",
            importance="medium",
        )

    elif any(term in text for term in low_popularity_terms):
        popularity = UniversalPreference(
            direction="prefer_low",
            importance="medium",
        )

    return {
        "price": price,
        "rating": rating,
        "popularity": popularity,
    }


async def extract_ranking_preferences(
    user_request: str,
) -> RankingPreferences:

    universal = extract_universal_preferences(user_request)

    prompt = f"""
Extract EVERY concrete product-attribute preference and
EVERY semantic product preference from the user's request.

Do not extract price, rating, or popularity.
Those are handled separately by Python.

Do not extract hard filters.

Extract every preference independently.

Example:

"I want an affordable phone with a great camera and long battery life."

The correct extraction is:

camera -> prefer_high
battery -> prefer_high

"affordable" is ignored because price is handled separately.

Concrete examples:

"lightweight"
-> weight / prefer_low

"lots of RAM"
-> ram / prefer_high

"large storage"
-> storage / prefer_high

"great camera"
-> camera / prefer_high

"long battery life"
-> battery / prefer_high

Semantic examples:

"good for photography"
-> photography suitability / prefer_high

"good for gaming"
-> gaming suitability / prefer_high

Do not resolve semantic preferences to catalog attributes.

USER REQUEST:
{user_request}
"""

    llm_result = await ranking_preferences_llm.ainvoke(prompt)

    print("\n=== RAW LLM ATTRIBUTE EXTRACTION ===")
    print(llm_result)

    return RankingPreferences(
        price=universal["price"],
        rating=universal["rating"],
        popularity=universal["popularity"],
        attributes=llm_result.attributes,
        semantic_preferences=llm_result.semantic_preferences,
    )