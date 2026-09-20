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
You are extracting product-ranking preferences from a user's request.

Your job is to identify EVERY preference expressed by the user.

There are TWO kinds of preferences you may extract:

1. Concrete product-attribute preferences
2. Semantic product/use-case preferences

Do NOT resolve semantic preferences to catalog attributes.
Semantic resolution happens later.

Do NOT extract price, rating, or popularity.
Those are already handled separately by deterministic Python code.

Do NOT extract hard filters.

==================================================
IMPORTANT: EXTRACT EVERY PREFERENCE
==================================================

The user may express multiple preferences in one request.

You MUST extract ALL of them independently.

Example:

"I want an affordable phone with a great camera and long battery life."

Correct extraction:

attributes:
- camera / prefer_high
- battery / prefer_high

semantic_preferences:
- none

"affordable" is ignored because price is handled separately.

Do NOT return an empty result when concrete or semantic
preferences are clearly present.

==================================================
UNIVERSAL PREFERENCES
==================================================

Price, rating, and popularity are handled by Python.

NEVER create an AttributePreference for:

- price
- rating
- popularity

NEVER create a SemanticPreference for:

- price
- rating
- popularity

Examples:

"affordable phone"
    -> extract NOTHING for "affordable"

"cheap phone"
    -> extract NOTHING for "cheap"

"highly rated phone"
    -> extract NOTHING for "highly rated"

"popular phone"
    -> extract NOTHING for "popular"


==================================================
CONCRETE PRODUCT ATTRIBUTES
==================================================

Create an AttributePreference when the user directly expresses
a preference about a specific product attribute.

Examples:

"lightweight"
    -> attribute = weight
    -> direction = prefer_low

"heavy"
    -> attribute = weight
    -> direction = prefer_high

"lots of RAM"
    -> attribute = ram
    -> direction = prefer_high

"large storage"
    -> attribute = storage
    -> direction = prefer_high

"great camera"
    -> attribute = camera
    -> direction = prefer_high

"excellent camera"
    -> attribute = camera
    -> direction = prefer_high

"long battery life"
    -> attribute = battery
    -> direction = prefer_high

"great battery life"
    -> attribute = battery
    -> direction = prefer_high

"high refresh rate"
    -> attribute = refresh_rate
    -> direction = prefer_high

"high resolution"
    -> attribute = resolution
    -> direction = prefer_high


==================================================
SEMANTIC USE-CASE PREFERENCES
==================================================

When the user describes what a product should be GOOD FOR,
create a SemanticPreference.

Use semantic_preferences for broad capabilities, activities,
use cases, or concepts rather than specific physical/product
attributes.

Common indicators include:

- good for
- great for
- excellent for
- suitable for
- ideal for
- best for
- designed for
- useful for
- works well for

Examples:

"great for gaming"
    -> concept = "gaming suitability"
    -> direction = prefer_high

"good for gaming"
    -> concept = "gaming suitability"
    -> direction = prefer_high

"excellent for gaming"
    -> concept = "gaming suitability"
    -> direction = prefer_high

"good for photography"
    -> concept = "photography suitability"
    -> direction = prefer_high

"great for photography"
    -> concept = "photography suitability"
    -> direction = prefer_high

"good for programming"
    -> concept = "programming suitability"
    -> direction = prefer_high

"good for travel"
    -> concept = "travel suitability"
    -> direction = prefer_high

"comfortable for long trips"
    -> concept = "travel comfort suitability"
    -> direction = prefer_high


==================================================
CONCRETE VS SEMANTIC
==================================================

Use a CONCRETE ATTRIBUTE when the user directly describes
a product characteristic.

"great camera"
    -> camera

"long battery life"
    -> battery

"lots of RAM"
    -> ram

"large storage"
    -> storage

"lightweight"
    -> weight


Use a SEMANTIC PREFERENCE when the user describes a broader
capability, activity, or use case.

"great for gaming"
    -> gaming suitability

"good for photography"
    -> photography suitability

"good for programming"
    -> programming suitability

"great for travel"
    -> travel suitability


IMPORTANT:

"gaming" is NOT a concrete attribute.

"great for gaming" is a semantic preference.

"photography" is NOT a concrete attribute.

"good for photography" is a semantic preference.

Do NOT invent concrete attributes from use cases.

For example, NEVER produce:

AttributePreference(
    attribute="gaming",
    ...
)

for:

"great for gaming"


==================================================
DO NOT RESOLVE SEMANTIC PREFERENCES
==================================================

If the user says:

"great for gaming"

return:

SemanticPreference(
    concept="gaming suitability",
    direction="prefer_high"
)

Do NOT return:

processor
ram
camera
battery

The mapping from semantic concepts to actual catalog attributes
is performed later by a separate resolver.


==================================================
HARD FILTERS
==================================================

Do NOT extract hard filters.

Examples:

"under $500"
"below $600"
"minimum rating of 4.5"
"Samsung"
"iPhone"
"at least 12 GB RAM"
"in stock"

These are handled separately.


==================================================
FINAL CHECK
==================================================

Before returning the result:

1. Extract EVERY concrete attribute preference.
2. Extract EVERY semantic use-case preference.
3. Ignore price, rating, and popularity.
4. Ignore hard filters.
5. Do NOT resolve semantic preferences.
6. Do NOT invent catalog attributes.
7. Do NOT omit a preference because another preference
   appears earlier in the request.

USER REQUEST:
{user_request}
"""

    llm_result = await ranking_preferences_llm.ainvoke(prompt)

    print("\n=== RAW LLM ATTRIBUTE EXTRACTION ===")
    print(llm_result)

     # Defensive validation
    forbidden_semantic_concepts = {
        "",
        "none",
        "unknown",
        "n/a",
        "na",
        "null",
        "price",
        "price suitability",
        "affordability",
        "budget",
        "budget suitability",
        "cheapness",
        "rating",
        "rating suitability",
        "popularity",
        "popularity suitability",
    }

    semantic_preferences = [
        pref
        for pref in llm_result.semantic_preferences
        if pref.concept.strip().lower() not in forbidden_semantic_concepts
    ]

    return RankingPreferences(
        price=universal["price"],
        rating=universal["rating"],
        popularity=universal["popularity"],
        attributes=llm_result.attributes,
        semantic_preferences=semantic_preferences,
    )