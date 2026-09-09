from typing import Any


def normalize(value: float, minimum: float, maximum: float) -> float:
    if maximum <= minimum:
        return 1.0

    return (value - minimum) / (maximum - minimum)


def rank_products(
    products: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    if not products:
        return []

    ratings = [
        float(product["rating"])
        for product in products
        if product.get("rating") is not None
    ]

    review_counts = [
        int(product["reviewCount"])
        for product in products
        if product.get("reviewCount") is not None
    ]

    prices = [
        float(product["price"])
        for product in products
        if product.get("price") is not None
    ]

    min_rating = min(ratings, default=0)
    max_rating = max(ratings, default=5)

    min_reviews = min(review_counts, default=0)
    max_reviews = max(review_counts, default=1)

    min_price = min(prices, default=0)
    max_price = max(prices, default=1)

    ranked = []

    for product in products:
        rating = float(product.get("rating") or 0)
        reviews = int(product.get("reviewCount") or 0)
        price = float(product.get("price") or 0)

        rating_score = normalize(
            rating,
            min_rating,
            max_rating,
        )

        popularity_score = normalize(
            reviews,
            min_reviews,
            max_reviews,
        )

        price_score = 1 - normalize(
            price,
            min_price,
            max_price,
        )

        score = (
            0.50 * rating_score
            + 0.25 * popularity_score
            + 0.25 * price_score
        )

        ranked.append({
            **product,
            "ranking_score": round(score, 4),
        })

    ranked.sort(
        key=lambda product: product["ranking_score"],
        reverse=True,
    )

    return ranked