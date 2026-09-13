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

Only create a rating preference when the user
explicitly talks about ratings, reviews, or being
highly/poorly rated.

Examples:

"best rated"
"highly rated"
"excellent reviews"
"good ratings"
"well reviewed"

extract:

direction = prefer_high

Examples:

"poor ratings"
"bad reviews"
"low rated"
"poorly reviewed"

extract:

direction = prefer_low

Do NOT infer rating from words such as:

"good"
"great"
"excellent"
"best"

when those words describe another product attribute.

Example:

"great camera"

means:

camera -> prefer_high

NOT:

rating -> prefer_high


POPULARITY:

Only create a popularity preference when the user
explicitly talks about popularity, sales, or how widely
a product is bought.

Examples:

"popular"
"bestselling"
"most popular"
"widely bought"
"best selling"
"many reviews"

extract:

direction = prefer_high

Examples:

"less popular"
"niche"

extract:

direction = prefer_low

Do NOT infer popularity from general words such as:

"good"
"great"
"excellent"
"best"


IMPORTANT:

Do NOT create a preference for rating or popularity
when the user did not explicitly mention those concepts.

Do NOT put price, rating, or popularity inside
the attributes list.

They have dedicated fields.


==================================================
CONCRETE ATTRIBUTE PREFERENCES
==================================================

Concrete product attributes are properties that the
user explicitly wants more, less, or a specific value of.

Examples:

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

"comfortable"
    concept = comfort suitability

These broad concepts MUST go into
semantic_preferences when no specific concrete
attribute is explicitly named.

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
    when it is clearly relevant but not strongly
    emphasized.

low
    when it is only a mild preference.

If the user did not express a preference,
DO NOT create one.


==================================================
ATTRIBUTE NAMING
==================================================

For explicit concrete attributes, preserve the
attribute concept expressed by the user.

Do NOT invent attributes.

The attribute name does NOT need to exactly match
the catalog's eventual attribute name.

Attribute-name resolution against the actual catalog
is handled by the preference resolver.

For example:

"battery life"
    may be extracted as:
    attribute = battery life

The resolver may later map this to:
    battery

if "battery" actually exists in the catalog.

Similarly:

"memory"
    may later resolve to:
    ram

if "ram" exists in the catalog.

Do NOT invent a catalog attribute during extraction.


==================================================
RULES
==================================================

1. Never extract hard filters.

2. Never invent database attributes.

3. Never put price, rating, or popularity into
   attributes.

4. Explicit concrete attributes go into attributes.

5. Broad concepts go into semantic_preferences.

6. Only create rating preferences when the user
   explicitly mentions ratings or reviews.

7. Only create popularity preferences when the user
   explicitly mentions popularity, sales, or how
   widely products are bought.

8. Only create price when the user expresses a
   price preference.

9. "cheap" means prefer_low, NOT prefer_high.

10. Importance describes how strongly the user cares
    about the preference.

11. Do not create preferences merely because a field
    exists in the product database.

12. Do not infer rating or popularity from general
    adjectives.

13. "great camera"
    -> camera prefer_high
    NOT rating prefer_high.

14. Explicit product attributes should go into
    attributes.

15. Broad concepts such as "good for programming",
    "good for gaming", "good for photography", or
    "comfortable" should go into semantic_preferences
    when no specific attribute is explicitly named.

16. Preserve the user's requested direction and
    importance.

USER REQUEST:
{user_request}
"""

    return await ranking_preferences_llm.ainvoke(prompt)