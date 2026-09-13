# Its job is:
# Look at the actual candidate products and determine which available attributes are relevant to the user's semantic preferences.
import json
from app.services.llm import llm

from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    RankingPreferences,
    ResolvedAttributePreference,
    ResolvedRankingPreferences,
)


preference_resolver_llm = llm.with_structured_output(
    ResolvedRankingPreferences
)


def collect_available_attributes(
    products: list[dict],
) -> list[str]:
    """
    Collect all attribute names that actually exist in the
    retrieved products.

    Example:

        products:
            {
                "attributes": {
                    "ram": "16 GB",
                    "weight": "1.2 kg"
                }
            }

        returns:
            ["ram", "weight"]
    """

    attributes: set[str] = set()

    for product in products:
        product_attributes = product.get("attributes")

        if not isinstance(product_attributes, dict):
            continue

        for attribute in product_attributes.keys():
            attributes.add(str(attribute))

    return sorted(attributes)


def build_attribute_summary(
    products: list[dict],
) -> list[dict]:

    """
    Build a compact representation of the candidates for the
    preference resolver.

    The resolver does not need the complete product objects.
    It only needs to understand which attributes actually
    exist and what kind of values they contain.
    """

    summary: list[dict] = []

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

def merge_attribute_preferences(
    existing: list[AttributePreference],
    resolved: list[ResolvedAttributePreference],
) -> list[ResolvedAttributePreference]:
    """
    Merge explicitly extracted attribute preferences with
    LLM-resolved semantic preferences.

    Explicit user preferences are preserved.

    Duplicate preferences are removed.
    """

    merged: list[ResolvedAttributePreference] = []

    seen: set[tuple] = set()

    # First preserve attributes explicitly mentioned by the user.
    for preference in existing:
        key = (
            preference.attribute,
            preference.direction,
            preference.importance,
            preference.value,
        )

        if key in seen:
            continue

        seen.add(key)

        merged.append(
            ResolvedAttributePreference(
                attribute=preference.attribute,
                direction=preference.direction,
                importance=preference.importance,
                value=preference.value,
                reason=None,
            )
        )

    # Then add attributes discovered by semantic resolution.
    for preference in resolved:
        key = (
            preference.attribute,
            preference.direction,
            preference.importance,
            preference.value,
        )

        if key in seen:
            continue

        seen.add(key)

        merged.append(preference)

    return merged


async def resolve_ranking_preferences(
    products: list[dict],
    preferences: RankingPreferences,
) -> ResolvedRankingPreferences:
    """
    Convert semantic preferences into concrete product attributes.

    Example:

        "good laptop for programming"

    might become:

        cpu   -> prefer_high / high
        ram   -> prefer_high / medium
        storage -> prefer_high / low

    Only attributes that actually exist in the retrieved products
    may be returned.
    """

    # ---------------------------------------------------------
    # No products
    # ---------------------------------------------------------

    if not products:
        return ResolvedRankingPreferences(
            price=preferences.price,
            rating=preferences.rating,
            popularity=preferences.popularity,
            attributes=[
                ResolvedAttributePreference(
                    attribute=preference.attribute,
                    direction=preference.direction,
                    importance=preference.importance,
                    value=preference.value,
                )
                for preference in preferences.attributes
            ],
        )

    # ---------------------------------------------------------
    # No semantic preferences
    # ---------------------------------------------------------

    if (
    not preferences.semantic_preferences
    and not preferences.attributes
    ):
        return ResolvedRankingPreferences(
        price=preferences.price,
        rating=preferences.rating,
        popularity=preferences.popularity,
        attributes=[],
        )

    # ---------------------------------------------------------
    # Available catalog attributes
    # ---------------------------------------------------------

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

    explicit_attributes = [
        {
            "attribute": preference.attribute,
            "direction": preference.direction,
            "importance": preference.importance,
            "value": preference.value,
        }
        for preference in preferences.attributes
    ]
    # ---------------------------------------------------------
    # Prompt
    # ---------------------------------------------------------

    prompt = f"""
You are a product recommendation preference resolver.

Your job is to convert user preference concepts into
actual product attributes that can be used by a
deterministic ranking system.

You are given:

SEMANTIC PREFERENCES:
{json.dumps(semantic_preferences, indent=2)}

EXPLICIT ATTRIBUTES:
{json.dumps(explicit_attributes, indent=2)}

AVAILABLE PRODUCT ATTRIBUTES:
{json.dumps(available_attributes, indent=2)}

RETRIEVED PRODUCTS:
{json.dumps(candidate_summary, indent=2)}

IMPORTANT RULES:

1. ONLY use attributes from AVAILABLE PRODUCT ATTRIBUTES.

2. NEVER invent an attribute.

3. The user's wording does NOT have to exactly match
   an available catalog attribute name.

4. Resolve semantically equivalent concepts to the
   actual catalog attribute name.

Examples:

"battery life" -> "battery" if "battery" exists
"memory" -> "ram" if "ram" exists
"disk space" -> "storage" if "storage" exists
"processing power" -> "processor" if "processor" exists
"display size" -> "screen_size" if "screen_size" exists

5. Only return the actual attribute name from AVAILABLE PRODUCT ATTRIBUTES.

   Never invent a new attribute name.

   If no available attribute represents the concept,
   return no attribute for that concept.

4. NEVER use:
   - price
   - rating
   - popularity
   as attributes.

Then renumber your existing rules accordingly.

So this part of your current resolver:

IMPORTANT RULES:

1. ONLY use attributes from AVAILABLE PRODUCT ATTRIBUTES.

2. NEVER invent an attribute.

3. Explicit attributes and semantic concepts may use
   wording that differs from the catalog attribute name.

4. Resolve each explicit attribute to the actual catalog
   attribute when there is a clear semantic match.

Examples:

"battery life" -> "battery" if "battery" exists

"memory" -> "ram" if "ram" exists

"disk space" -> "storage" if "storage" exists

"processing power" -> "processor" if "processor" exists

"display size" -> "screen_size" if "screen_size" exists

5. Only return the actual attribute name from
   AVAILABLE PRODUCT ATTRIBUTES.

6. If an explicit attribute already exactly matches
   an available catalog attribute, preserve it.

7. If no available catalog attribute represents the
   concept, do not return it.

8. Preserve direction, importance, and value from
   explicit attributes.

9. For semantic preferences, select only attributes
   genuinely relevant to the concept.

10. Prefer a small number of highly relevant attributes.

11. NEVER use price, rating, or popularity as attributes.

12. Do not create hard filters.

13. Do not select an attribute merely because it exists.

14. Do not return duplicate attributes.
"""

    # ---------------------------------------------------------
    # LLM resolution
    # ---------------------------------------------------------

    resolved = await preference_resolver_llm.ainvoke(
        prompt
    )

    # ---------------------------------------------------------
    # Validate LLM output against actual catalog attributes
    # ---------------------------------------------------------

    validated_resolved: list[ResolvedAttributePreference] = []

    available_attribute_set = set(
        available_attributes
    )

    for preference in resolved.attributes:
        if preference.attribute not in available_attribute_set:
            print(
                "WARNING: resolver returned unavailable "
                f"attribute: {preference.attribute}"
            )
            continue

        if preference.attribute in {
            "price",
            "rating",
            "popularity",
        }:
            print(
                "WARNING: resolver returned universal "
                f"attribute: {preference.attribute}"
            )
            continue

        validated_resolved.append(preference)

    # ---------------------------------------------------------
    # Merge explicit + resolved preferences
    # ---------------------------------------------------------

    merged_attributes = merge_attribute_preferences(
        preferences.attributes,
        validated_resolved,
    )

    # ---------------------------------------------------------
    # Final result
    # ---------------------------------------------------------

    return ResolvedRankingPreferences(
        price=preferences.price,
        rating=preferences.rating,
        popularity=preferences.popularity,
        attributes=merged_attributes,
    )