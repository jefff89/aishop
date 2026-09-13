from pydantic import BaseModel, Field

from app.services.llm import llm

from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    RankingPreferences,
    ResolvedAttributePreference,
    ResolvedRankingPreferences,
    SemanticPreference
)


# ============================================================
# GEMMA OUTPUT
# ============================================================

class GemmaResolvedAttributes(BaseModel):
    attributes: list[ResolvedAttributePreference] = Field(
        default_factory=list
    )


gemma_resolver_llm = llm.with_structured_output(
    GemmaResolvedAttributes
)


# ============================================================
# EXACT CATALOG MATCHING
# ============================================================

def get_catalog_attributes(
    products: list[dict],
) -> set[str]:

    attributes: set[str] = set()

    for product in products:

        product_attributes = product.get(
            "attributes"
        )

        if not isinstance(
            product_attributes,
            dict,
        ):
            continue

        for attribute in product_attributes:
            attributes.add(
                attribute.strip().lower()
            )

    return attributes


def resolve_exact_attribute(
    preference: AttributePreference,
    catalog_attributes: set[str],
) -> ResolvedAttributePreference | None:

    source_attribute = (
        preference.attribute.strip()
    )

    normalized_attribute = (
        source_attribute.lower()
    )

    if normalized_attribute not in catalog_attributes:
        return None

    return ResolvedAttributePreference(
        source_attribute=source_attribute,
        attribute=normalized_attribute,
        direction=preference.direction,
        importance=preference.importance,
        value=preference.value,
        reason="Exact catalog attribute match",
    )


# ============================================================
# GEMMA RESOLUTION
# ============================================================

async def resolve_with_gemma(
    unresolved_attributes: list[AttributePreference],
    unresolved_semantic_preferences: list[SemanticPreference],
    catalog_attributes: set[str],
) -> GemmaResolvedAttributes:

    if (
        not unresolved_attributes
        and not unresolved_semantic_preferences
    ):
        return GemmaResolvedAttributes(
            attributes=[]
        )

    prompt = f"""
You are a product attribute resolver.

Your job is to map unresolved user preferences to
EXACTLY one of the supplied catalog attributes.

The catalog attributes are authoritative.

==================================================
CATALOG ATTRIBUTES
==================================================

{sorted(catalog_attributes)}

==================================================
UNRESOLVED CONCRETE ATTRIBUTES
==================================================

{[p.model_dump() for p in unresolved_attributes]}

==================================================
UNRESOLVED SEMANTIC PREFERENCES
==================================================

{[p.model_dump() for p in unresolved_semantic_preferences]}

==================================================
RESOLUTION RULES
==================================================

1. Every unresolved preference must be evaluated.

2. If a preference has a reasonable semantic mapping
   to a catalog attribute, RETURN that mapping.

3. The returned "attribute" MUST be exactly one of the
   catalog attributes listed above.

4. Preserve the original user wording in "source_attribute".

5. Preserve "direction" and "importance".

6. For semantic preferences, "value" must be null.

7. Return ONLY successfully resolved attributes.

8. Do NOT return:
   - price
   - rating
   - popularity
   - hard filters
   - semantic preferences

9. Do NOT invent catalog attributes.

==================================================
IMPORTANT EXAMPLES
==================================================

Semantic preference:
    photography suitability

Catalog contains:
    camera

Resolution:
    photography suitability -> camera

Semantic preference:
    long battery life

Catalog contains:
    battery

Resolution:
    long battery life -> battery

Semantic preference:
    lightweight

Catalog contains:
    weight

Resolution:
    lightweight -> weight

Semantic preference:
    large storage

Catalog contains:
    storage

Resolution:
    large storage -> storage

==================================================
CURRENT TASK
==================================================

Resolve every supplied unresolved preference that can
reasonably be mapped to a catalog attribute.

For example, if the input is:

photography suitability

and the catalog contains:

camera

you MUST return:

source_attribute = "photography suitability"
attribute = "camera"
direction = "prefer_high"
importance = "high"
value = null

Do not return an empty result when a reasonable
catalog mapping exists.

Return only the resolved attributes.
"""

    return await gemma_resolver_llm.ainvoke(
        prompt
    )

# ============================================================
# MAIN RESOLVER
# ============================================================

async def resolve_ranking_preferences(
    products: list[dict],
    preferences: RankingPreferences,
) -> ResolvedRankingPreferences:

    print(
        "\n=== RESOLVING RANKING PREFERENCES ==="
    )

    catalog_attributes = get_catalog_attributes(
        products
    )

    print(
        "Catalog attributes:",
        catalog_attributes,
    )

    resolved_attributes = []
    unresolved_attributes = []

    # --------------------------------------------------------
    # 1. EXACT MATCHES IN PYTHON
    # --------------------------------------------------------
    for preference in preferences.attributes:

        resolved = resolve_exact_attribute(
            preference,
            catalog_attributes,
        )

        if resolved is not None:

            print(
                "Exact match:",
                preference.attribute,
                "->",
                resolved.attribute,
            )

            resolved_attributes.append(
                resolved
            )

        else:

            print(
                "Unresolved:",
                preference.attribute,
            )

            unresolved_attributes.append(
                preference
            )

    # --------------------------------------------------------
    # 2. SEMANTIC PREFERENCES
    # --------------------------------------------------------
    unresolved_semantic_preferences = (
        preferences.semantic_preferences
    )

    if unresolved_semantic_preferences:

        print(
            "Unresolved semantic preferences:",
            unresolved_semantic_preferences,
        )

    # --------------------------------------------------------
    # 3. SEND ONLY UNRESOLVED ITEMS TO GEMMA
    # --------------------------------------------------------
    if (
        unresolved_attributes
        or unresolved_semantic_preferences
    ):

        gemma_result = await resolve_with_gemma(
            unresolved_attributes=unresolved_attributes,
            unresolved_semantic_preferences=(
                unresolved_semantic_preferences
            ),
            catalog_attributes=catalog_attributes,
        )

        print(
            "\n=== GEMMA RESOLUTION ==="
        )

        print(
            gemma_result
        )

        resolved_attributes.extend(
            gemma_result.attributes
        )

    # --------------------------------------------------------
    # 4. MERGE EVERYTHING INTO FINAL PREFERENCES
    # --------------------------------------------------------
    resolved = ResolvedRankingPreferences(
        price=preferences.price,
        rating=preferences.rating,
        popularity=preferences.popularity,
        attributes=resolved_attributes,
    )

    print(
        "\n=== FINAL RESOLVED PREFERENCES ==="
    )

    print(resolved)

    return resolved