#  "How good is each candidate according to
#      those preferences?"
#               ↓
#     ranked products + score breakdown


# this file does: deterministic scoring

import re

from app.services.recommendation import RankingPreferences


PREFERENCE_WEIGHTS = {
    "low": 0.10,
    "medium": 0.20,
    "high": 0.40,
}


def parse_number(value) -> float | None:
    if value is None:
        return None

    match = re.search(
        r"\d+(?:\.\d+)?",
        str(value),
    )

    if not match:
        return None

    return float(match.group())


def calculate_weights(
    preferences: RankingPreferences,
) -> dict[str, float]:

    raw_weights = {
        "price": PREFERENCE_WEIGHTS[preferences.price],
        "rating": PREFERENCE_WEIGHTS[preferences.rating],
        "popularity": PREFERENCE_WEIGHTS[preferences.popularity],
        "weight": PREFERENCE_WEIGHTS[preferences.weight],
        "performance": PREFERENCE_WEIGHTS[preferences.performance],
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

    # Cheaper product = higher score.
    return 1.0 - (
        (price - minimum)
        / (maximum - minimum)
    )


def calculate_rating_score(product: dict) -> float:

    rating = parse_number(product.get("rating"))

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
        parse_number(p.get("reviewCount"))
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


def calculate_weight_score(product: dict) -> float:

    attributes = product.get("attributes") or {}

    weight = parse_number(
        attributes.get("weight")
    )

    if weight is None:
        return 0.0

    # Lighter = better.
    if weight <= 1.3:
        return 1.0

    if weight <= 1.6:
        return 0.9

    if weight <= 2.0:
        return 0.7

    if weight <= 2.5:
        return 0.4

    return 0.1


def calculate_performance_score(product: dict) -> float:

    attributes = product.get("attributes") or {}

    ram = parse_number(
        attributes.get("ram")
    )

    if ram is None:
        return 0.0

    if ram >= 32:
        return 1.0

    if ram >= 16:
        return 0.9

    if ram >= 12:
        return 0.7

    if ram >= 8:
        return 0.5

    return 0.2


def score_product(
    product: dict,
    products: list[dict],
    weights: dict[str, float],
) -> dict:

    scores = {
        "price": calculate_price_score(
            product,
            products,
        ),
        "rating": calculate_rating_score(
            product,
        ),
        "popularity": calculate_popularity_score(
            product,
            products,
        ),
        "weight": calculate_weight_score(
            product,
        ),
        "performance": calculate_performance_score(
            product,
        ),
    }

    final_score = sum(
        scores[name] * weights[name]
        for name in scores
    )

    return {
        "product": product,
        "score": round(final_score, 4),
        "breakdown": {
            name: round(value, 4)
            for name, value in scores.items()
        },
        "weights": {
            name: round(value, 4)
            for name, value in weights.items()
        },
    }


def rank_products(
    products: list[dict],
    preferences: RankingPreferences,
) -> list[dict]:

    if not products:
        return []

    weights = calculate_weights(
        preferences
    )

    ranked = [
        score_product(
            product,
            products,
            weights,
        )
        for product in products
    ]

    ranked.sort(
        key=lambda item: item["score"],
        reverse=True,
    )

    return ranked