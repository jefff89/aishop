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
ATTRIBUTE_MEANINGS = {
    "processor": (
        "processing performance, CPU/chipset capability, "
        "computational performance, and performance in demanding workloads"
    ),
    "ram": (
        "memory capacity, multitasking capability, and ability "
        "to keep applications active"
    ),
    "battery": (
        "battery capacity and battery life, including how long "
        "the device can operate between charges"
    ),
    "camera": (
        "photo and video capture quality, imaging capability, "
        "and photography performance"
    ),
    "storage": (
        "internal storage capacity and available space for "
        "apps, files, photos, and videos"
    ),
    "screen": (
        "display characteristics such as screen size, panel type, "
        "refresh rate, and general display quality"
    ),
    "weight": (
        "physical weight, portability, and how light or heavy "
        "the device is"
    ),
    "brand": (
        "manufacturer or product brand"
    ),
    "color": (
        "physical device color or finish"
    ),
    "category": (
        "type or category of product"
    ),
}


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

    # Only describe attributes that actually exist in the catalog.
    catalog_attribute_meanings = {
        attr: ATTRIBUTE_MEANINGS.get(
            attr,
            "No additional meaning provided."
        )
        for attr in sorted(catalog_attributes)
    }

    prompt = f"""
You are a product attribute resolver.

Your job is to map unresolved user preferences to
EXACTLY one of the supplied catalog attributes.

The catalog attributes are authoritative.

You are NOT extracting preferences.
You are NOT ranking products.
You are NOT inventing new attributes.

You are only resolving an unresolved preference
to the most semantically appropriate catalog attribute.

==================================================
CATALOG ATTRIBUTES AND MEANINGS
==================================================

{catalog_attribute_meanings}

IMPORTANT:

The attribute name alone is NOT enough.

Choose the catalog attribute whose MEANING best represents
the user's preference.

Do not choose an attribute merely because the word appears
superficially related.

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

1. Evaluate EVERY unresolved preference independently.

2. Resolve a preference only when there is a reasonable
   semantic mapping to one of the supplied catalog attributes.

3. The returned "attribute" MUST be exactly one of the
   catalog attributes listed above.

4. Choose the attribute whose MEANING most directly represents
   the user's preference.

5. Preserve the original preference wording in "source_attribute".

6. Preserve the original "direction".

7. Preserve the original "importance".

8. For semantic preferences, "value" MUST be null.

9. Return ONLY successfully resolved attributes.

10. Do NOT return unresolved semantic preferences.

11. Do NOT invent catalog attributes.

12. Do NOT map a semantic use case to an unrelated attribute
    merely because that attribute is available.

13. Do NOT return:
    - price
    - rating
    - popularity
    - hard filters
    - semantic preferences
    - attributes that are not in the supplied catalog

==================================================
SEMANTIC RESOLUTION EXAMPLES
==================================================

"gaming suitability"
    -> processor

Reason:
Gaming suitability is primarily represented by processing
performance in this catalog.

"gaming performance"
    -> processor

"good for gaming"
    -> processor

"photography suitability"
    -> camera

"good for photography"
    -> camera

"long battery life"
    -> battery

"good battery life"
    -> battery

"multitasking"
    -> ram

"large storage"
    -> storage

"lightweight"
    -> weight

"portable"
    -> weight

==================================================
IMPORTANT DISTINCTIONS
==================================================

Do NOT map:

"gaming suitability"
    -> camera

Gaming is a performance/use-case concept, while camera
represents photography and imaging.

Do NOT map:

"photography suitability"
    -> processor

Photography is primarily represented by camera capability.

Do NOT map:

"travel suitability"
    -> camera

unless the supplied catalog meaning explicitly indicates
that camera is the best representation.

Always choose based on ATTRIBUTE MEANING, not word overlap.

==================================================
SEMANTIC PREFERENCE RESOLUTION
==================================================

For every semantic preference:

1. Understand the user's underlying goal.
2. Compare that goal against the meanings of ALL supplied
   catalog attributes.
3. Select the single best matching catalog attribute.
4. Return that catalog attribute.
5. Preserve direction and importance.
6. Set value to null.

Example:

Input:

SemanticPreference(
    concept="gaming suitability",
    direction="prefer_high",
    importance="medium"
)

Catalog:

processor
ram
battery
camera
storage
weight

Meanings:

processor = processing performance
ram = multitasking memory
battery = battery life
camera = photography capability
storage = storage capacity
weight = physical weight

Correct resolution:

source_attribute = "gaming suitability"
attribute = "processor"
direction = "prefer_high"
importance = "medium"
value = null

==================================================
CONCRETE ATTRIBUTE RESOLUTION
==================================================

Concrete attributes should also be resolved based on meaning.

For example:

attribute="graphics"
    may resolve to processor

if "processor" is the most appropriate available
catalog attribute.

However, NEVER invent "graphics" as a catalog attribute.

The returned attribute must always come from the supplied catalog.

==================================================
NO FORCED MAPPING
==================================================

Do not force a mapping when no reasonable catalog attribute
represents the preference.

For example, if the user asks for:

"excellent speakers"

and the catalog contains only:

processor
ram
battery
camera
storage
weight

do NOT arbitrarily map speakers to camera or processor.

Return no resolved attribute for that preference.

==================================================
CURRENT TASK
==================================================

Resolve every supplied unresolved preference that can
reasonably be mapped to a catalog attribute.

Return ONLY the resolved attributes.

Do not explain your answer outside the structured output.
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

    # print(
    #     "\n=== FINAL RESOLVED PREFERENCES ==="
    # )

    # print(resolved)

    return resolved