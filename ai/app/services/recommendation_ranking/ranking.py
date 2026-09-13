#  "How good is each candidate according to
#      those preferences?"
#               ↓
#     ranked products + score breakdown


# this file does: deterministic scoring

import re
from typing import Literal, Any
from pydantic import BaseModel

from app.services.recommendation_ranking.recommendation import (
    PreferenceDirection,
    PreferenceImportance,
    ResolvedAttributePreference,
    ResolvedRankingPreferences,
)
AttributeType = Literal[
    "numeric",
    "categorical",
    "ordinal",
]


class AttributeDefinition(BaseModel):
    name: str
    type: AttributeType
    unit: str | None = None
    values: list[str] | None = None

ATTRIBUTE_DEFINITIONS = {
    "ram": AttributeDefinition(
        name="ram",
        type="numeric",
        unit="GB",
    ),

    "storage": AttributeDefinition(
        name="storage",
        type="numeric",
        unit="GB",
    ),

    "weight": AttributeDefinition(
        name="weight",
        type="numeric",
        unit="kg",
    ),

    "battery": AttributeDefinition(
        name="battery",
        type="numeric",
        unit="mAh",
    ),

    "camera": AttributeDefinition(
        name="camera",
        type="numeric",
        unit="MP",
    ),

    "refresh_rate": AttributeDefinition(
        name="refresh_rate",
        type="numeric",
        unit="Hz",
    ),

    "screen_size": AttributeDefinition(
        name="screen_size",
        type="numeric",
        unit="inch",
    ),

    "panel_type": AttributeDefinition(
        name="panel_type",
        type="categorical",
        values=[
            "LED",
            "QLED",
            "OLED",
        ],
    ),

    "resolution": AttributeDefinition(
        name="resolution",
        type="ordinal",
        values=[
            "HD",
            "Full HD",
            "2K",
            "4K",
            "8K",
        ],
    ),
}

PREFERENCE_WEIGHTS: dict[PreferenceImportance, float] = {
    "low": 0.10,
    "medium": 0.20,
    "high": 0.40,
}


# ============================================================
# Basic helpers
# ============================================================


def parse_number(value: Any) -> float | None:
    """
    Extract the first numeric value from a value.

    Examples:

        1199.99      -> 1199.99
        "1199.99"    -> 1199.99
        "16 GB"      -> 16
        "1.17 kg"    -> 1.17
    """

    if value is None:
        return None

    if isinstance(value, bool):
        return None

    if isinstance(value, (int, float)):
        return float(value)

    match = re.search(
        r"-?\d+(?:\.\d+)?",
        str(value),
    )

    if not match:
        return None

    return float(match.group())


def normalize_text(value: Any) -> str:
    """
    Normalize categorical values for comparison.
    """

    if value is None:
        return ""

    return str(value).strip().lower()


def normalize_min_max(
    value: float,
    minimum: float,
    maximum: float,
) -> float:
    """
    Normalize value to 0..1.

    minimum -> 0
    maximum -> 1
    """

    if maximum <= minimum:
        return 0.5

    return (value - minimum) / (
        maximum - minimum
    )


# ============================================================
# Universal product scores
# ============================================================


def calculate_price_score(
    product: dict,
    min_price: float | None,
    max_price: float | None,
    direction: PreferenceDirection,
) -> float:
    """
    Calculate normalized price preference score.

    prefer_low:
        cheaper products score higher.

    prefer_high:
        more expensive products score higher.
    """

    price = parse_number(
        product.get("price")
    )

    if (
        price is None
        or min_price is None
        or max_price is None
    ):
        return 0.0

    normalized = normalize_min_max(
        price,
        min_price,
        max_price,
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    if direction == "prefer_high":
        return normalized

    return 0.0


def calculate_rating_score(
    product: dict,
    min_rating: float | None,
    max_rating: float | None,
    direction: PreferenceDirection,
) -> float:
    """
    Calculate normalized rating score.
    """

    rating = parse_number(
        product.get("rating")
    )

    if (
        rating is None
        or min_rating is None
        or max_rating is None
    ):
        return 0.0

    normalized = normalize_min_max(
        rating,
        min_rating,
        max_rating,
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    if direction == "prefer_high":
        return normalized

    return 0.0


def calculate_popularity_score(
    product: dict,
    min_review_count: float | None,
    max_review_count: float | None,
    direction: PreferenceDirection,
) -> float:
    """
    Use review count as a simple popularity signal.

    This is intentionally deterministic.
    """

    review_count = parse_number(
        product.get("reviewCount")
    )

    if (
        review_count is None
        or min_review_count is None
        or max_review_count is None
    ):
        return 0.0

    normalized = normalize_min_max(
        review_count,
        min_review_count,
        max_review_count,
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    if direction == "prefer_high":
        return normalized

    return 0.0


# ============================================================
# Attribute scores
# ============================================================

def calculate_ordinal_score(
    value: object,
    definition: AttributeDefinition,
    direction: str,
) -> float | None:
    if value is None:
        return None

    if not definition.values:
        return None

    normalized_value = str(value).strip().lower()

    values = [
        item.strip().lower()
        for item in definition.values
    ]

    if normalized_value not in values:
        return None

    index = values.index(normalized_value)

    if len(values) == 1:
        score = 1.0
    else:
        score = index / (len(values) - 1)

    if direction == "prefer_low":
        score = 1.0 - score

    return score


def calculate_numeric_attribute_score(
    product: dict,
    attribute: str,
    direction: PreferenceDirection,
    attribute_min: float | None,
    attribute_max: float | None,
) -> float:
    """
    Score a numeric product attribute.

    Example:

        weight -> prefer_low
        ram    -> prefer_high
    """

    attributes = product.get("attributes")

    if not isinstance(attributes, dict):
        return 0.0

    value = parse_number(
        attributes.get(attribute)
    )

    if (
        value is None
        or attribute_min is None
        or attribute_max is None
    ):
        return 0.0

    normalized = normalize_min_max(
        value,
        attribute_min,
        attribute_max,
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    if direction == "prefer_high":
        return normalized

    return 0.0


def calculate_categorical_attribute_score(
    product: dict,
    preference: ResolvedAttributePreference,
) -> float:
    """
    Score a categorical attribute.

    If a concrete value is requested:

        color = black

    matching products score 1.0,
    non-matching products score 0.0.

    For boolean attributes, common representations are normalized.
    """

    attributes = product.get("attributes")

    if not isinstance(attributes, dict):
        return 0.0

    raw_value = attributes.get(
        preference.attribute
    )

    if raw_value is None:
        return 0.0

    if preference.value is not None:
        product_value = normalize_text(
            raw_value
        )

        desired_value = normalize_text(
            preference.value
        )

        return (
            1.0
            if product_value == desired_value
            else 0.0
        )

    # --------------------------------------------------------
    # No explicit value.
    #
    # For categorical data we cannot meaningfully determine
    # "higher" or "lower", so don't pretend that we can.
    # --------------------------------------------------------

    return 0.0


def calculate_attribute_score(
    product: dict,
    preference: ResolvedAttributePreference,
    attribute_ranges: dict,
) -> float | None:
    attribute = preference.attribute
    value = product.get("attributes", {}).get(attribute)

    if value is None:
        return None

    definition = ATTRIBUTE_DEFINITIONS.get(attribute)

    # Unknown attributes fall back to the existing numeric behavior.
    if definition is None:
        numeric_value = parse_number(value)

        if numeric_value is None:
            return None

        attribute_range = attribute_ranges.get(attribute)

        if not attribute_range:
            return None

        min_value, max_value = attribute_range

        score = normalize_min_max(
            numeric_value,
            min_value,
            max_value,
        )

        if preference.direction == "prefer_low":
            score = 1.0 - score

        return score

    if definition.type == "numeric":
        numeric_value = parse_number(value)

        if numeric_value is None:
            return None

        attribute_range = attribute_ranges.get(attribute)

        if not attribute_range:
            return None

        min_value, max_value = attribute_range

        score = normalize_min_max(
            numeric_value,
            min_value,
            max_value,
        )

        if preference.direction == "prefer_low":
            score = 1.0 - score

        return score

    if definition.type == "categorical":
        if preference.value is None:
            return None

        return (
            1.0
            if str(value).strip().lower()
            == preference.value.strip().lower()
            else 0.0
        )

    if definition.type == "ordinal":
        return calculate_ordinal_score(
            value=value,
            definition=definition,
            direction=preference.direction,
        )

    return None

# ============================================================
# Range calculation
# ============================================================


def calculate_product_ranges(
    products: list[dict],
) -> dict[str, tuple[float, float]]:
    """
    Calculate numeric ranges once for the complete candidate set.

    This avoids repeatedly scanning all products for every product
    being scored.
    """

    values_by_attribute: dict[
        str,
        list[float],
    ] = {}

    # Universal fields
    universal_fields = {
        "price": lambda product: product.get("price"),
        "rating": lambda product: product.get("rating"),
        "reviewCount": lambda product: product.get(
            "reviewCount"
        ),
    }

    for attribute, getter in universal_fields.items():
        values: list[float] = []

        for product in products:
            value = parse_number(
                getter(product)
            )

            if value is not None:
                values.append(value)

        if values:
            values_by_attribute[attribute] = values

    # Product attributes
    for product in products:
        attributes = product.get("attributes")

        if not isinstance(attributes, dict):
            continue

        for attribute, raw_value in attributes.items():
            value = parse_number(raw_value)

            if value is None:
                continue

            values_by_attribute.setdefault(
                attribute,
                [],
            ).append(value)

    return {
        attribute: (
            min(values),
            max(values),
        )
        for attribute, values in values_by_attribute.items()
        if values
    }


# ============================================================
# Preference weights
# ============================================================


def calculate_preference_weights(
    preferences: ResolvedRankingPreferences,
) -> dict[str, float]:
    """
    Convert preference importance into ranking weights.

    Only explicitly expressed/resolved preferences participate.

    Example:

        price high   -> 0.40
        weight medium -> 0.20
        ram medium   -> 0.20
        storage low  -> 0.10

    The values are normalized before being used.
    """

    raw_weights: dict[str, float] = {}

    if preferences.price is not None:
        raw_weights["price"] = PREFERENCE_WEIGHTS[
            preferences.price.importance
        ]

    if preferences.rating is not None:
        raw_weights["rating"] = PREFERENCE_WEIGHTS[
            preferences.rating.importance
        ]

    if preferences.popularity is not None:
        raw_weights["popularity"] = PREFERENCE_WEIGHTS[
            preferences.popularity.importance
        ]

    for index, preference in enumerate(
        preferences.attributes
    ):
        key = (
            f"attribute:{preference.attribute}"
            f":{preference.value}"
            f":{index}"
        )

        raw_weights[key] = PREFERENCE_WEIGHTS[
            preference.importance
        ]

    total = sum(raw_weights.values())

    if total <= 0:
        return {}

    return {
        key: weight / total
        for key, weight in raw_weights.items()
    }


# ============================================================
# Product scoring
# ============================================================


def score_product(
    product: dict,
    ranges: dict[str, tuple[float, float]],
    preferences: ResolvedRankingPreferences,
) -> tuple[
    float,
    dict[str, float],
    dict[str, float],
]:
    """
    Calculate the final deterministic score for one product.

    Returns:

        total_score
        universal_score_breakdown
        attribute_score_breakdown
    """

    weights = calculate_preference_weights(
        preferences
    )

    universal_scores: dict[str, float] = {}
    attribute_scores: dict[str, float] = {}

    weighted_score = 0.0

    # --------------------------------------------------------
    # Price
    # --------------------------------------------------------

    if preferences.price is not None:
        min_price, max_price = ranges.get(
            "price",
            (None, None),
        )

        score = calculate_price_score(
            product=product,
            min_price=min_price,
            max_price=max_price,
            direction=preferences.price.direction,
        )

        universal_scores["price"] = score

        weight = weights.get(
            "price",
            0.0,
        )

        weighted_score += (
            score * weight
        )

    # --------------------------------------------------------
    # Rating
    # --------------------------------------------------------

    if preferences.rating is not None:
        min_rating, max_rating = ranges.get(
            "rating",
            (None, None),
        )

        score = calculate_rating_score(
            product=product,
            min_rating=min_rating,
            max_rating=max_rating,
            direction=preferences.rating.direction,
        )

        universal_scores["rating"] = score

        weight = weights.get(
            "rating",
            0.0,
        )

        weighted_score += (
            score * weight
        )

    # --------------------------------------------------------
    # Popularity
    # --------------------------------------------------------

    if preferences.popularity is not None:
        min_review_count, max_review_count = ranges.get(
            "reviewCount",
            (None, None),
        )

        score = calculate_popularity_score(
            product=product,
            min_review_count=min_review_count,
            max_review_count=max_review_count,
            direction=preferences.popularity.direction,
        )

        universal_scores["popularity"] = score

        weight = weights.get(
            "popularity",
            0.0,
        )

        weighted_score += (
            score * weight
        )

    # --------------------------------------------------------
    # Product attributes
    # --------------------------------------------------------

    for index, preference in enumerate(
        preferences.attributes
    ):
        key = (
            f"attribute:{preference.attribute}"
            f":{preference.value}"
            f":{index}"
        )

        score = calculate_attribute_score(
            product=product,
            preference=preference,
            attribute_ranges=ranges,
        )

        # Missing/unavailable attribute is not the same
        # as a bad attribute value.
        if score is None:
            continue

        attribute_scores[
            preference.attribute
        ] = score

        weight = weights.get(
            key,
            0.0,
        )

        weighted_score += (
            score * weight
        )

    return (
            weighted_score,
            universal_scores,
            attribute_scores,
    )


# ============================================================
# Ranking
# ============================================================


def rank_products(
    products: list[dict],
    preferences: ResolvedRankingPreferences,
) -> list[dict]:
    """
    Rank products according to resolved preferences.

    The ranking itself is completely deterministic.
    """

    if not products:
        return []


    ranges = calculate_product_ranges(products)

    ranked_products: list[dict] = []

    for product in products:
        (
            score,
            universal_scores,
            attribute_scores,
        ) = score_product(
            product=product,
            ranges=ranges,
            preferences=preferences,
        )

        ranked_product = {
            **product,
            "recommendationScore": round(
                score,
                4,
            ),
            "scoreBreakdown": universal_scores,
            "attributeScores": attribute_scores,
        }

        ranked_products.append(
            ranked_product
        )

    ranked_products.sort(
        key=lambda product: product[
            "recommendationScore"
        ],
        reverse=True,
    )

    return ranked_products