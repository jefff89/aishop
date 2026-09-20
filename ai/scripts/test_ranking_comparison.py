from app.services.recommendation_ranking.ml.dataset import (
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ranking_comparison import (
    compare_rankings,
)
from app.services.recommendation_ranking.ranking_engine import (
    create_ranking_engine,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)


def test_compare_deterministic_and_ml_rankings() -> None:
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

    deterministic_engine = create_ranking_engine(
        "deterministic",
    )

    ml_engine = create_ranking_engine(
        "ml",
        model=model,
    )

    comparison = compare_rankings(
        products=query.products,
        preferences=query.preferences,
        deterministic_engine=deterministic_engine,
        ml_engine=ml_engine,
    )

    assert len(comparison.candidates) == len(
        query.products
    )

    assert all(
        candidate.deterministic_rank is not None
        for candidate in comparison.candidates
    )

    assert all(
        candidate.ml_rank is not None
        for candidate in comparison.candidates
    )

    assert all(
        candidate.ml_score is not None
        for candidate in comparison.candidates
    )