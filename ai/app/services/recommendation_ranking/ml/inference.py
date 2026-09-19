from __future__ import annotations

from app.services.recommendation_ranking.ml.dataset import (
    build_ranking_dataset,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.recommendation import (
    ResolvedRankingPreferences,
)


def rank_candidates_with_ml(
    products: list[dict],
    preferences: ResolvedRankingPreferences,
    model: MLRankingModel,
) -> list[dict]:
    """
    Rank candidate products using the trained ML ranking model.

    Feature engineering and candidate-relative normalization are
    performed by the same dataset pipeline used during training.
    """

    if not products:
        return []

    dataset = build_ranking_dataset(
        products,
        preferences,
    )

    predictions = model.rank(dataset)

    products_by_id = {
        str(product["id"]): product
        for product in products
    }

    ranked_products: list[dict] = []

    for prediction in predictions:
        product = products_by_id.get(
            prediction.product_id
        )

        if product is None:
            continue

        ranked_products.append(product)

    return ranked_products