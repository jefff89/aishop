from pydantic import BaseModel, Field

from app.services.llm import llm

from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    RankingPreferences,
    ResolvedAttributePreference,
    ResolvedRankingPreferences,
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
    catalog_attributes: set[str],
) -> GemmaResolvedAttributes:

    if not unresolved_attributes:
        return GemmaResolvedAttributes(
            attributes=[]
        )

    prompt = f"""
Resolve the user's unresolved product attributes
against the supplied catalog attributes.

You are ONLY resolving attribute names.

Do NOT resolve:
- price
- rating
- popularity
- hard filters
- semantic preferences

Only return attributes that you can reasonably map
to one of the supplied catalog attributes.

The catalog attributes are authoritative.

CATALOG ATTRIBUTES:
{sorted(catalog_attributes)}

UNRESOLVED USER ATTRIBUTES:
{unresolved_attributes}

For every resolved attribute:

source_attribute:
    The original attribute requested by the user.

attribute:
    The matching catalog attribute.

direction:
    Preserve the user's direction.

importance:
    Preserve the user's importance.

value:
    Preserve the user's requested value.

reason:
    Briefly explain the mapping.

Do not invent catalog attributes.

Do not return unresolved attributes.

Return only successfully resolved attributes.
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
    # 2. SEND ONLY UNRESOLVED ATTRIBUTES TO GEMMA
    # --------------------------------------------------------

    if unresolved_attributes:

        gemma_result = await resolve_with_gemma(
            unresolved_attributes,
            catalog_attributes,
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
    # 3. MERGE EVERYTHING INTO FINAL PREFERENCES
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