from app.services.recommendation_ranking.ml.dataset import (
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.evaluate import (
    evaluate_model,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)


def main() -> None:
    queries = build_synthetic_ranking_queries(
        query_count=50,
        candidate_count=8,
        seed=42,
    )

    dataset = build_multi_query_ranking_dataset(
        queries,
    )

    model = MLRankingModel.load(
        "models/ranking/ranking_model.txt"
    )

    ml_metrics = evaluate_model(
        model,
        dataset,
    )

    print("\n=== RANKING EVALUATION ===")
    print()

    print("ML")
    print(
        f"  NDCG@5:      {ml_metrics.ndcg_at_5:.4f}"
    )
    print(
        f"  NDCG@10:     {ml_metrics.ndcg_at_10:.4f}"
    )
    print(
        f"  MRR@5:       {ml_metrics.mrr_at_5:.4f}"
    )
    print(
        f"  Precision@5: {ml_metrics.precision_at_5:.4f}"
    )
    print(
        f"  Queries:     {ml_metrics.query_count}"
    )

    print()
    print(
        "The deterministic baseline is the teacher used "
        "to generate the current synthetic labels."
    )
    print(
        "These metrics therefore measure how closely ML "
        "approximates that baseline."
    )


if __name__ == "__main__":
    main()