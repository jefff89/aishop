from __future__ import annotations

from app.services.recommendation_ranking.ml.dataset import (
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)
from app.services.recommendation_ranking.ranking_engine import (
    create_ranking_engine,
)


def test_deterministic_ranking_engine() -> None:
    queries = build_synthetic_ranking_queries(
        query_count=1,
        candidate_count=8,
        seed=42,
    )

    query = queries[0]

    engine = create_ranking_engine(
        "deterministic",
    )

    ranked_products = engine.rank(
        query.products,
        query.preferences,
    )

    assert len(ranked_products) == len(
        query.products
    )


def test_ml_ranking_engine() -> None:
    queries = build_synthetic_ranking_queries(
        query_count=10,
        candidate_count=8,
        seed=42,
    )

    query = queries[0]

    dataset = build_multi_query_ranking_dataset(
        queries,
    )

    model = MLRankingModel()
    model.fit(dataset)

    engine = create_ranking_engine(
        "ml",
        model=model,
    )

    ranked_products = engine.rank(
        query.products,
        query.preferences,
    )

    assert len(ranked_products) == len(
        query.products
    )