#  "How good is each candidate according to
#      those preferences?"
#               ↓
#     ranked products + score breakdown


# this file does: deterministic scoring

import re
from typing import Any

from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    ResolvedRankingPreferences,
)


PREFERENCE_WEIGHTS = {
    "low": 0.10,
    "medium": 0.20,
    "high": 0.40,
}


def parse_number(value: Any) -> float | None:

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

    return str(value).strip().lower()


def normalize_min_max(
    value: float,
    minimum: float,
    maximum: float,
) -> float:

    if maximum == minimum:
        return 1.0

    return (value - minimum) / (
        maximum - minimum
    )

# def calculate_price_score(
#     product: dict,
#     products: list[dict],
#     direction: str,
# ) -> float:

#     prices = []

#     for item in products:
#         raw_price = item.get("price")

#         print(
#             "PRICE DEBUG:",
#             item.get("name"),
#             "raw=",
#             raw_price,
#             "parsed=",
#             parse_number(raw_price),
#         )

#         price = parse_number(raw_price)

#         if price is not None:
#             prices.append(price)

#     raw_product_price = product.get("price")
#     product_price = parse_number(raw_product_price)

#     print(
#         "PRODUCT PRICE DEBUG:",
#         product.get("name"),
#         "raw=",
#         raw_product_price,
#         "parsed=",
#         product_price,
#     )

#     if product_price is None or not prices:
#         print("PRICE SCORE = 0 because price is missing")
#         return 0.0

#     minimum = min(prices)
#     maximum = max(prices)

#     normalized = normalize_min_max(
#         product_price,
#         minimum,
#         maximum,
#     )

#     if direction == "prefer_low":
#         score = 1.0 - normalized
#     else:
#         score = normalized

#     print(
#         "PRICE SCORE:",
#         product.get("name"),
#         "min=",
#         minimum,
#         "max=",
#         maximum,
#         "normalized=",
#         normalized,
#         "score=",
#         score,
#     )

#     return score

def calculate_price_score(
    product: dict,
    products: list[dict],
    direction: str,
) -> float:

    prices = []

    for item in products:

        price = parse_number(
            item.get("price")
        )

        if price is not None:
            prices.append(price)

    product_price = parse_number(
        product.get("price")
    )

    if product_price is None or not prices:
        return 0.0

    minimum = min(prices)
    maximum = max(prices)

    normalized = normalize_min_max(
        product_price,
        minimum,
        maximum,
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    return normalized


def calculate_rating_score(
    product: dict,
    direction: str,
) -> float:

    rating = parse_number(
        product.get("rating")
    )

    if rating is None:
        return 0.0

    normalized = max(
        0.0,
        min(rating / 5.0, 1.0),
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    return normalized

def calculate_popularity_score(
    product: dict,
    products: list[dict],
    direction: str,
) -> float:

    review_counts = []

    for item in products:

        count = parse_number(
            item.get("reviewCount")
        )

        if count is not None:
            review_counts.append(count)

    product_count = parse_number(
        product.get("reviewCount")
    )

    if product_count is None or not review_counts:
        return 0.0

    maximum = max(review_counts)

    if maximum == 0:
        return 0.0

    normalized = product_count / maximum

    if direction == "prefer_low":
        return 1.0 - normalized

    return normalized


def calculate_numeric_attribute_score(
    product: dict,
    products: list[dict],
    attribute: str,
    direction: str,
) -> float:

    values = []

    for item in products:

        attributes = item.get("attributes")

        if not isinstance(attributes, dict):
            continue

        value = parse_number(
            attributes.get(attribute)
        )

        if value is not None:
            values.append(value)

    product_attributes = product.get(
        "attributes"
    )

    if not isinstance(product_attributes, dict):
        return 0.0

    product_value = parse_number(
        product_attributes.get(attribute)
    )

    if product_value is None or not values:
        return 0.0

    minimum = min(values)
    maximum = max(values)

    normalized = normalize_min_max(
        product_value,
        minimum,
        maximum,
    )

    if direction == "prefer_low":
        return 1.0 - normalized

    return normalized


def calculate_categorical_attribute_score(
    product: dict,
    attribute: str,
    direction: str,
    preferred_value: str | None,
) -> float:

    if preferred_value is None:
        return 0.0

    product_attributes = product.get(
        "attributes"
    )

    if not isinstance(product_attributes, dict):
        return 0.0

    actual_value = product_attributes.get(
        attribute
    )

    if actual_value is None:
        return 0.0

    actual = normalize_text(actual_value)
    preferred = normalize_text(preferred_value)

    # Handle boolean values such as:
    # True / "true" / "yes"
    boolean_aliases = {
        "true": {"true", "yes", "y", "1"},
        "false": {"false", "no", "n", "0"},
    }

    if preferred in boolean_aliases:
        return float(
            actual in boolean_aliases[preferred]
        )

    return float(actual == preferred)


def calculate_attribute_score(
    product: dict,
    products: list[dict],
    preference: AttributePreference,
) -> float:

    if preference.direction == "prefer_value":

        return calculate_categorical_attribute_score(
            product=product,
            attribute=preference.attribute,
            direction=preference.direction,
            preferred_value=preference.value,
        )

    return calculate_numeric_attribute_score(
        product=product,
        products=products,
        attribute=preference.attribute,
        direction=preference.direction,
    )


def calculate_preference_weights(
    preferences: ResolvedRankingPreferences,
) -> dict[str, float]:

    raw_weights: dict[str, float] = {}

    # Only include criteria that the user actually
    # expressed.
    if preferences.price is not None:

        raw_weights["price"] = (
            PREFERENCE_WEIGHTS[
                preferences.price.importance
            ]
        )

    if preferences.rating is not None:

        raw_weights["rating"] = (
            PREFERENCE_WEIGHTS[
                preferences.rating.importance
            ]
        )

    if preferences.popularity is not None:

        raw_weights["popularity"] = (
            PREFERENCE_WEIGHTS[
                preferences.popularity.importance
            ]
        )

    for attribute in preferences.attributes:

        key = f"attribute:{attribute.attribute}"

        raw_weights[key] = (
            PREFERENCE_WEIGHTS[
                attribute.importance
            ]
        )

    total = sum(raw_weights.values())

    if total == 0:
        return {}

    return {
        key: value / total
        for key, value in raw_weights.items()
    }


def score_product(
    product: dict,
    products: list[dict],
    preferences: ResolvedRankingPreferences,
) -> dict:

    weights = calculate_preference_weights(
        preferences
    )

    breakdown: dict[str, float] = {}
    attribute_breakdown: dict[str, float] = {}

    # --------------------------------------------
    # Price
    # --------------------------------------------

    if preferences.price is not None:

        score = calculate_price_score(
            product,
            products,
            preferences.price.direction,
        )

        breakdown["price"] = score

    # --------------------------------------------
    # Rating
    # --------------------------------------------

    if preferences.rating is not None:

        score = calculate_rating_score(
            product,
            preferences.rating.direction,
        )

        breakdown["rating"] = score

    # --------------------------------------------
    # Popularity
    # --------------------------------------------

    if preferences.popularity is not None:

        score = calculate_popularity_score(
            product,
            products,
            preferences.popularity.direction,
        )

        breakdown["popularity"] = score

    # --------------------------------------------
    # Attributes
    # --------------------------------------------

    for preference in preferences.attributes:

        score = calculate_attribute_score(
            product,
            products,
            preference,
        )

        attribute_breakdown[
            preference.attribute
        ] = score

    # --------------------------------------------
    # Final weighted score
    # --------------------------------------------

    final_score = 0.0

    for criterion, weight in weights.items():

        if criterion == "price":

            score = breakdown.get(
                "price",
                0.0,
            )

        elif criterion == "rating":

            score = breakdown.get(
                "rating",
                0.0,
            )

        elif criterion == "popularity":

            score = breakdown.get(
                "popularity",
                0.0,
            )

        elif criterion.startswith(
            "attribute:"
        ):

            attribute = criterion.split(
                ":",
                1,
            )[1]

            score = attribute_breakdown.get(
                attribute,
                0.0,
            )

        else:
            continue

        final_score += score * weight

    return {
        "product": product,
        "score": round(final_score, 4),
        "breakdown": breakdown,
        "attribute_breakdown": attribute_breakdown,
        "weights": weights,
    }


def rank_products(
    products: list[dict],
    preferences: ResolvedRankingPreferences,
) -> list[dict]:

    print("\n=== RAW FIRST PRODUCT ===")
    print(products[0])

    if not products:
        return []

    scored_products = [
        score_product(
            product=product,
            products=products,
            preferences=preferences,
        )
        for product in products
    ]

    scored_products.sort(
        key=lambda item: item["score"],
        reverse=True,
    )

    return scored_products