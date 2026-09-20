from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)
from app.services.recommendation_ranking.ranking_comparison import (
    compare_rankings,
)
from app.services.recommendation_ranking.ranking_engine import (
    create_ranking_engine,
)


def main() -> None:
    queries = build_synthetic_ranking_queries(
        query_count=10,
        candidate_count=8,
        seed=42,
    )

    query = queries[0]

    model = MLRankingModel.load(
        "models/ranking/ranking_model.txt"
    )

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

    print("\n=== RANKING COMPARISON ===")
    print()

    for candidate in comparison.candidates:
        print(
            f"{candidate.product_name:<24} "
            f"det={candidate.deterministic_rank:<3} "
            f"ml={candidate.ml_rank:<3} "
            f"det_score={candidate.deterministic_score!s:<10} "
            f"ml_score={candidate.ml_score!s}"
        )


if __name__ == "__main__":
    main()

    # PYTHONPATH=. python scripts/show_ranking_comparison.py