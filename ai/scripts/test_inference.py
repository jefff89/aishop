from __future__ import annotations

from app.services.recommendation_ranking.ml.dataset import (
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.inference import (
    rank_candidates_with_ml,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)


def test_rank_candidates_with_ml() -> None:
    queries = build_synthetic_ranking_queries(
        query_count=1,
        candidate_count=8,
        seed=42,
    )

    query = queries[0]

    dataset = build_multi_query_ranking_dataset(
        [query],
    )

    model = MLRankingModel()
    model.fit(dataset)

    ranked_products = rank_candidates_with_ml(
        products=query.products,
        preferences=query.preferences,
        model=model,
    )

    assert len(ranked_products) == len(
        query.products
    )

    ranked_ids = [
        str(item.product["id"])
        for item in ranked_products
    ]

    original_ids = {
        str(product["id"])
        for product in query.products
    }

    assert set(ranked_ids) == original_ids

    assert all(
    isinstance(item.score, float)
    for item in ranked_products
)