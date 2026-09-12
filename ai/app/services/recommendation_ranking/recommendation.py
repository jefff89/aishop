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

class ResolvedAttributePreference(BaseModel):
    """
    A semantic preference resolved into an actual product attribute.

    `reason` is useful for debugging/explainability but does not
    participate in ranking.
    """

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
    RankingPreferences
)


async def extract_ranking_preferences(
    user_request: str,
) -> RankingPreferences:

    prompt = f"""
Extract SOFT product-ranking preferences from the user's
shopping request.

These preferences will be used by a deterministic
product-ranking system.

IMPORTANT:
Do NOT extract hard filters.

Hard filters are handled separately by the product
catalog search.

Examples of hard filters:
- maximum/minimum price
- category
- brand
- minimum rating
- stock
- exact model

Only extract preferences that should influence the
ordering of products that already satisfy the hard
requirements.

==================================================
UNIVERSAL PREFERENCES
==================================================

PRICE:

When the user says:

"cheap"
"affordable"
"inexpensive"
"budget"
"low cost"

extract:

direction = prefer_low
importance = high

When the user says:

"very cheap"
"as cheap as possible"
"cheapest"
"lowest price"

extract:

direction = prefer_low
importance = high

When the user says:

"premium"
"expensive"
"luxury"

extract:

direction = prefer_high
importance = medium

IMPORTANT:

The word "cheap" MUST produce:

direction = prefer_low
importance = high

Never produce importance="medium" for "cheap"
unless the user explicitly weakens the preference.


RATING:

"best rated", "highly rated", "excellent reviews"
    direction = prefer_high

"poor ratings", "low rated"
    direction = prefer_low


POPULARITY:

"popular", "bestselling", "most popular"
    direction = prefer_high

"less popular", "niche"
    direction = prefer_low


IMPORTANT:

Do NOT create a preference for rating or popularity
when the user did not mention them.

Do NOT put price, rating, or popularity inside
the attributes list.

They have dedicated fields.

==================================================
CONCRETE ATTRIBUTE PREFERENCES
==================================================

"lightweight"
    attribute = weight
    direction = prefer_low

"large storage"
    attribute = storage
    direction = prefer_high

"lots of RAM"
    attribute = ram
    direction = prefer_high

"high refresh rate"
    attribute = refresh_rate
    direction = prefer_high

"high resolution"
    attribute = resolution
    direction = prefer_high

"water resistant"
    attribute = water_resistant
    direction = prefer_value
    value = yes

"noise cancellation"
    attribute = noise_cancellation
    direction = prefer_value
    value = yes

"laptop compartment"
    attribute = laptop_compartment
    direction = prefer_value
    value = yes

"large capacity"
    attribute = capacity
    direction = prefer_high


IMPORTANT:

Only extract concrete attributes when the user
explicitly refers to them.

Do NOT invent arbitrary attributes.

For example:

"lightweight laptop"

is:

attribute = weight
direction = prefer_low

NOT:

attribute = performance


==================================================
SEMANTIC PREFERENCES
==================================================

Some requests express a broad concept rather than
a specific database attribute.

Examples:

"good for programming"
    concept = programming suitability

"good for gaming"
    concept = gaming suitability

"good for travel"
    concept = travel suitability

"good for photography"
    concept = photography suitability


These MUST go into semantic_preferences.

Do NOT turn semantic concepts directly into
database attributes.

For example:

"good for programming"

MUST NOT produce:

attribute = performance

Instead produce:

concept = programming suitability


==================================================
IMPORTANCE
==================================================

Use:

high
    when the user strongly emphasizes the preference.

medium
    when it is clearly relevant but not strongly emphasized.

low
    when it is only a mild preference.

If the user did not express a preference,
DO NOT create one.

==================================================
RULES
==================================================

1. Never extract hard filters.

2. Never invent database attributes.

3. Never put price, rating, or popularity into
   attributes.

4. Explicit concrete attributes go into attributes.

5. Broad concepts go into semantic_preferences.

6. Only create rating/popularity preferences when
   the user actually mentions them.

7. Only create price when the user actually expresses
   a price preference.

8. "cheap" means prefer_low, NOT prefer_high.

9. importance describes how strongly the user cares
   about the preference.

10. Do not create preferences merely because a field
    exists in the product database.

USER REQUEST:
{user_request}
"""

    return await ranking_preferences_llm.ainvoke(prompt)