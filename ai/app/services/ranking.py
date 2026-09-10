#  "How good is each candidate according to
#      those preferences?"
#               ↓
#     ranked products + score breakdown


# this file does: deterministic scoring

import re
from typing import Any

from app.services.recommendation import (
    AttributePreference,
    RankingPreferences,
)


PREFERENCE_WEIGHTS = {
    "low": 0.10,
    "medium": 0.20,
    "high": 0.40,
}


def parse_number(value: Any) -> float | None:
    """
    Extract the first number from a value.

    Examples:

    "16 GB"       -> 16
    "165 Hz"      -> 165
    "1.4 kg"      -> 1.4
    "$999.99"     -> 999.99
    16            -> 16
    """

    if value is None:
        return None

    match = re.search(
        r"-?\d+(?:\.\d+)?",
        str(value),
    )

    if not match:
        return None

    return float(match.group())


def normalize_text(value: Any) -> str:
    if value is None:
        return ""

    return str(value).strip().lower()


def calculate_weights(
    preferences: RankingPreferences,
) -> dict[str, float]:

    raw_weights = {
        "price": PREFERENCE_WEIGHTS[preferences.price],
        "rating": PREFERENCE_WEIGHTS[preferences.rating],
        "popularity": PREFERENCE_WEIGHTS[
            preferences.popularity
        ],
    }

    total = sum(raw_weights.values())

    return {
        key: value / total
        for key, value in raw_weights.items()
    }


def calculate_price_score(
    product: dict,
    products: list[dict],
) -> float:

    price = parse_number(product.get("price"))

    if price is None:
        return 0.0

    prices = [
        parse_number(p.get("price"))
        for p in products
    ]

    prices = [
        price
        for price in prices
        if price is not None
    ]

    if len(prices) <= 1:
        return 1.0

    minimum = min(prices)
    maximum = max(prices)

    if maximum == minimum:
        return 1.0

    return 1.0 - (
        (price - minimum)
        / (maximum - minimum)
    )


def calculate_rating_score(
    product: dict,
) -> float:

    rating = parse_number(
        product.get("rating")
    )

    if rating is None:
        return 0.0

    return max(
        0.0,
        min(rating / 5.0, 1.0),
    )


def calculate_popularity_score(
    product: dict,
    products: list[dict],
) -> float:

    review_count = parse_number(
        product.get("reviewCount")
    )

    if review_count is None:
        return 0.0

    review_counts = [
        parse_number(
            p.get("reviewCount")
        )
        for p in products
    ]

    review_counts = [
        count
        for count in review_counts
        if count is not None
    ]

    if not review_counts:
        return 0.0

    maximum = max(review_counts)

    if maximum == 0:
        return 0.0

    return review_count / maximum


def get_attributes(
    product: dict,
) -> dict[str, Any]:

    attributes = product.get("attributes")

    if not isinstance(attributes, dict):
        return {}

    return attributes


def calculate_numeric_attribute_score(
    product: dict,
    products: list[dict],
    preference: AttributePreference,
) -> float:

    attributes = get_attributes(product)

    value = parse_number(
        attributes.get(preference.attribute)
    )

    if value is None:
        return 0.0

    values = []

    for candidate in products:
        candidate_attributes = get_attributes(
            candidate
        )

        candidate_value = parse_number(
            candidate_attributes.get(
                preference.attribute
            )
        )

        if candidate_value is not None:
            values.append(candidate_value)

    if len(values) <= 1:
        return 1.0

    minimum = min(values)
    maximum = max(values)

    if maximum == minimum:
        return 1.0

    normalized = (
        (value - minimum)
        / (maximum - minimum)
    )

    if preference.direction == "prefer_low":
        return 1.0 - normalized

    return normalized


def calculate_categorical_attribute_score(
    product: dict,
    preference: AttributePreference,
) -> float:

    attributes = get_attributes(product)

    actual_value = normalize_text(
        attributes.get(preference.attribute)
    )

    if not actual_value:
        return 0.0

    desired_value = normalize_text(
        preference.value
    )

    if not desired_value:
        return 0.0

    if actual_value == desired_value:
        return 1.0

    return 0.0


def calculate_attribute_score(
    product: dict,
    products: list[dict],
    preference: AttributePreference,
) -> float:

    attributes = get_attributes(product)

    if preference.attribute not in attributes:
        return 0.0

    value = attributes.get(
        preference.attribute
    )

    if value is None:
        return 0.0

    if preference.direction == "prefer_value":
        return calculate_categorical_attribute_score(
            product,
            preference,
        )

    numeric_value = parse_number(value)

    if numeric_value is None:
        return 0.0

    return calculate_numeric_attribute_score(
        product,
        products,
        preference,
    )


def calculate_attribute_preferences_score(
    product: dict,
    products: list[dict],
    preferences: list[AttributePreference],
) -> tuple[float, dict[str, float]]:

    if not preferences:
        return 0.0, {}

    scores = {}

    for preference in preferences:

        key = preference.attribute

        # If the same attribute somehow appears twice,
        # keep the strongest score.
        score = calculate_attribute_score(
            product,
            products,
            preference,
        )

        scores[key] = max(
            scores.get(key, 0.0),
            score,
        )

    total = sum(scores.values())

    if not scores:
        return 0.0, {}

    return total / len(scores), scores


def score_product(
    product: dict,
    products: list[dict],
    preferences: RankingPreferences,
) -> dict:

    universal_weights = calculate_weights(
        preferences
    )

    price_score = calculate_price_score(
        product,
        products,
    )

    rating_score = calculate_rating_score(
        product,
    )

    popularity_score = calculate_popularity_score(
        product,
        products,
    )

    attribute_score, attribute_breakdown = (
        calculate_attribute_preferences_score(
            product,
            products,
            preferences.attributes,
        )
    )

    universal_score = (
        price_score
        * universal_weights["price"]
        + rating_score
        * universal_weights["rating"]
        + popularity_score
        * universal_weights["popularity"]
    )

    # Attribute preferences are applied as an additional
    # soft-ranking signal.
    #
    # The attribute component gets 40% of the final score
    # when attributes exist.
    #
    # Universal criteria get 60%.
    if preferences.attributes:

        final_score = (
            universal_score * 0.60
            + attribute_score * 0.40
        )

    else:

        final_score = universal_score

    return {
        "product": product,

        "score": round(
            final_score,
            4,
        ),

        "breakdown": {
            "price": round(
                price_score,
                4,
            ),
            "rating": round(
                rating_score,
                4,
            ),
            "popularity": round(
                popularity_score,
                4,
            ),
            "attributes": round(
                attribute_score,
                4,
            ),
        },

        "attribute_breakdown": {
            name: round(
                score,
                4,
            )
            for name, score in attribute_breakdown.items()
        },

        "weights": universal_weights,
    }


def rank_products(
    products: list[dict],
    preferences: RankingPreferences,
) -> list[dict]:

    if not products:
        return []

    ranked = [
        score_product(
            product,
            products,
            preferences,
        )
        for product in products
    ]

    ranked.sort(
        key=lambda item: item["score"],
        reverse=True,
    )

    return ranked