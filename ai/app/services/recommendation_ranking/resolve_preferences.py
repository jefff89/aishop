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
    explicit_preferences: list[AttributePreference],
    resolved_preferences: list[ResolvedAttributePreference],
) -> list[ResolvedAttributePreference]:

    merged: list[ResolvedAttributePreference] = []

    resolved_sources = {
        preference.source_attribute
        for preference in resolved_preferences
    }

    # Resolved preferences are authoritative.
    for preference in resolved_preferences:
        if any(
            existing.attribute == preference.attribute
            and existing.value == preference.value
            for existing in merged
        ):
            continue

        merged.append(preference)

    # Preserve explicit preferences only when the resolver
    # did not resolve them.
    for preference in explicit_preferences:
        if preference.attribute in resolved_sources:
            continue

        # Exact catalog attributes that the resolver didn't
        # return can still be preserved.
        if any(
            existing.attribute == preference.attribute
            for existing in merged
        ):
            continue

        merged.append(
            ResolvedAttributePreference(
                source_attribute=preference.attribute,
                attribute=preference.attribute,
                direction=preference.direction,
                importance=preference.importance,
                value=preference.value,
            )
        )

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

Your job is to convert semantic preferences and explicit
user preferences into actual product attributes that can
be used by a deterministic ranking system.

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

3. Explicit attributes may use wording that differs from
   the catalog attribute name.

4. Resolve each explicit attribute to the actual catalog
   attribute when there is a clear semantic match.

   For every explicit attribute that has a matching catalog
   attribute, return a resolved preference.

   The source_attribute field MUST contain the original
   explicit attribute wording.

   The attribute field MUST contain the actual catalog
   attribute name.

   Example:

   Input:
   {{
       "attribute": "battery life",
       "direction": "prefer_high",
       "importance": "medium"
   }}

   Available:
   ["battery", "camera", "ram", "storage"]

   Return:

   {{
       "source_attribute": "battery life",
       "attribute": "battery",
       "direction": "prefer_high",
       "importance": "medium"
   }}

5. Do not omit an explicit attribute merely because it is
   not itself an exact catalog attribute name.

   If it has a clear semantic match, resolve it.

6. Examples of semantic resolution:

   "battery life" -> "battery"
   "memory" -> "ram"
   "disk space" -> "storage"
   "processing power" -> "processor"
   "display size" -> "screen"

7. Only return the actual attribute name from
   AVAILABLE PRODUCT ATTRIBUTES.

8. If no available catalog attribute represents the
   concept, do not return an attribute for that concept.

9. If an explicit attribute already exactly matches an
   available catalog attribute, preserve it.

10. Preserve direction, importance, and value from
    explicit attributes.

11. For semantic preferences, select only attributes
    genuinely relevant to the concept.

12. Prefer a small number of highly relevant attributes.

13. NEVER use price, rating, or popularity as attributes.

14. Do not create hard filters.

15. Do not select an attribute merely because it exists.

16. Do not return duplicate attributes.

17. For every resolved attribute, return the original
    source_attribute and the resolved catalog attribute.

IMPORTANT OUTPUT REQUIREMENT:

You MUST inspect every item in EXPLICIT ATTRIBUTES.

For each explicit attribute:

- If it exactly matches an available catalog attribute,
  return it.
- If it has a clear semantic match to an available catalog
  attribute, return the resolved catalog attribute.
- If there is no reasonable match, omit it.

For this input:

EXPLICIT ATTRIBUTES:
{json.dumps(explicit_attributes, indent=2)}

AVAILABLE PRODUCT ATTRIBUTES:
{json.dumps(available_attributes, indent=2)}

the expected resolution is:

"camera" -> "camera"
"battery life" -> "battery"

Therefore, if "camera" and "battery" are available,
the attributes list MUST contain both preferences.

Do not return an empty attributes list when explicit
attributes have valid catalog matches.
"""

    # ---------------------------------------------------------
    # LLM resolution
    # ---------------------------------------------------------
    print("\n=== EXPLICIT ATTRIBUTES ===")
    print(json.dumps(explicit_attributes, indent=2))

    print("\n=== AVAILABLE ATTRIBUTES ===")
    print(json.dumps(available_attributes, indent=2))

    resolved = await preference_resolver_llm.ainvoke(
        prompt
    )
    print("\n=== RAW RESOLVER OUTPUT ===")
    print(resolved)

    print("\n=== RESOLVER TYPE ===")
    print(type(resolved))

    print("\n=== RESOLVER ATTRIBUTES ===")
    for preference in resolved.attributes:
        print(preference.model_dump())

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