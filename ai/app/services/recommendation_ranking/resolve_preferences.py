# Its job is:
# Look at the actual candidate products and determine which available attributes are relevant to the user's semantic preferences.

from app.services.llm import llm

from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    RankingPreferences,
    ResolvedRankingPreferences,
)


preference_resolver_llm = llm.with_structured_output(
    ResolvedRankingPreferences
)


def collect_available_attributes(
    products: list[dict],
) -> list[str]:

    attributes: set[str] = set()

    for product in products:
        product_attributes = product.get("attributes")

        if not isinstance(product_attributes, dict):
            continue

        for attribute in product_attributes.keys():
            attributes.add(attribute)

    return sorted(attributes)


def build_attribute_summary(
    products: list[dict],
) -> list[dict]:

    """
    Build a compact representation of the candidates.

    The resolver does not need the complete product objects.
    It only needs to understand which attributes actually
    exist and what kind of values they contain.
    """

    summary = []

    for product in products:
        attributes = product.get("attributes")

        if not isinstance(attributes, dict):
            continue

        summary.append(
            {
                "name": product.get("name"),
                "attributes": attributes,
            }
        )

    return summary


async def resolve_ranking_preferences(
    products: list[dict],
    preferences: RankingPreferences,
) -> ResolvedRankingPreferences:

    # Nothing to resolve.
    if not products:

        return ResolvedRankingPreferences(
            price=preferences.price,
            rating=preferences.rating,
            popularity=preferences.popularity,
            attributes=preferences.attributes,
        )

    # If there are no semantic concepts, simply preserve
    # the explicit preferences.
    if not preferences.semantic_preferences:

        return ResolvedRankingPreferences(
            price=preferences.price,
            rating=preferences.rating,
            popularity=preferences.popularity,
            attributes=preferences.attributes,
        )

    available_attributes = collect_available_attributes(
        products
    )

    candidate_summary = build_attribute_summary(
        products
    )

    semantic_preferences = [
        {
            "concept": preference.concept,
            "direction": preference.direction,
            "importance": preference.importance,
        }
        for preference in preferences.semantic_preferences
    ]

    prompt = f"""
You are a product recommendation preference resolver.

Your job is to translate broad semantic shopping
preferences into concrete attributes that actually
exist in the candidate products.

Do NOT invent attributes.

==================================================
SEMANTIC USER PREFERENCES
==================================================

{semantic_preferences}

==================================================
AVAILABLE PRODUCT ATTRIBUTES
==================================================

{available_attributes}

==================================================
CANDIDATE PRODUCTS
==================================================

{candidate_summary}

==================================================
TASK
==================================================

For each semantic preference, select the available
product attributes that are genuinely relevant.

Example:

semantic preference:
"programming suitability"

available attributes:

ram
storage
weight
screen
gpu
brand
color

A reasonable resolution could be:

ram -> prefer_high
storage -> prefer_high
gpu -> prefer_high

But do NOT automatically select every available
attribute.

Only select attributes that genuinely contribute
to the semantic concept.

==================================================
IMPORTANT RULES
==================================================

1. Only use attributes from AVAILABLE PRODUCT
   ATTRIBUTES.

2. Never invent an attribute.

3. Never create "performance" unless it actually
   exists in AVAILABLE PRODUCT ATTRIBUTES.

4. Never use:
   price
   rating
   popularity

   as attributes.

   They have dedicated ranking criteria.

5. Keep all explicit concrete attributes supplied
   by the original preference extractor.

6. If a semantic preference cannot be mapped
   confidently, do not force a mapping.

7. Do not create hard filters.

8. All returned attributes are SOFT preferences.

9. Preserve the importance of the semantic
   preference when converting it into attributes.

==================================================
EXPLICIT ATTRIBUTES ALREADY EXTRACTED
==================================================

{preferences.attributes}
"""

    resolved = await preference_resolver_llm.ainvoke(
        prompt
    )

    existing_attributes = {
        (
            preference.attribute,
            preference.direction,
            preference.value,
        )
        for preference in preferences.attributes
    }

    merged_attributes = list(
        preferences.attributes
    )

    for preference in resolved.attributes:

        # Never allow the resolver to sneak universal
        # criteria into attributes.
        if preference.attribute in {
            "price",
            "rating",
            "popularity",
        }:
            continue

        key = (
            preference.attribute,
            preference.direction,
            preference.value,
        )

        if key not in existing_attributes:
            merged_attributes.append(preference)

    return ResolvedRankingPreferences(
        price=preferences.price,
        rating=preferences.rating,
        popularity=preferences.popularity,
        attributes=merged_attributes,
    )