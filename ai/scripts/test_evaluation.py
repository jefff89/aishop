from app.services.recommendation_ranking.ml.evaluate import (
    evaluate_deterministic_baseline,
    evaluate_model_per_query,
)
from app.services.recommendation_ranking.ml.split import (
    split_ranking_queries,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)
from app.services.recommendation_ranking.ml.train import (
    train_and_evaluate,
)


def main():
    # ---------------------------------------------------------
    # 1. Generate synthetic ranking queries
    # ---------------------------------------------------------

    queries = build_synthetic_ranking_queries(
        query_count=50,
        candidate_count=8,
        seed=42,
    )

    print("Total queries:", len(queries))

    # ---------------------------------------------------------
    # 2. Split BY QUERY
    # ---------------------------------------------------------

    split = split_ranking_queries(
        queries,
        train_ratio=0.70,
        validation_ratio=0.15,
        test_ratio=0.15,
        seed=42,
    )

    print()
    print("=== QUERY SPLIT ===")
    print(f"Train:      {len(split.train)}")
    print(f"Validation: {len(split.validation)}")
    print(f"Test:       {len(split.test)}")

    # ---------------------------------------------------------
    # 3. Train + select + final test evaluation
    # ---------------------------------------------------------

    result = train_and_evaluate(
        split=split,
    )

    # ---------------------------------------------------------
    # 4. Evaluate deterministic baseline on TEST
    # ---------------------------------------------------------

    baseline_metrics = evaluate_deterministic_baseline(
        split.test
    )

    print()
    print("=== TEST BASELINE ===")
    print(
        f"NDCG@5:       "
        f"{baseline_metrics.ndcg_at_5:.4f}"
    )
    print(
        f"NDCG@10:      "
        f"{baseline_metrics.ndcg_at_10:.4f}"
    )
    print(
        f"MRR@5:        "
        f"{baseline_metrics.mrr_at_5:.4f}"
    )
    print(
        f"Precision@5:  "
        f"{baseline_metrics.precision_at_5:.4f}"
    )

    # ---------------------------------------------------------
    # 5. Inspect final test rankings
    # ---------------------------------------------------------

    # Build test dataset again because the selected model needs
    # the same feature representation used during evaluation.
    from app.services.recommendation_ranking.ml.dataset import (
        build_multi_query_ranking_dataset,
    )

    test_dataset = build_multi_query_ranking_dataset(
        split.test
    )

    test_results = evaluate_model_per_query(
        result.selected_model,
        test_dataset,
    )

    print()
    print("=== SAMPLE TEST RANKINGS ===")

    for query_result in test_results[:3]:
        print()
        print(
            f"Query {query_result.query_index}"
        )
        print(
            "Ranking:",
            query_result.ranked_product_ids,
        )


    print("\n=== FINAL TRAINING ===")

    train_validation_candidates = sum(
        len(query.products)
        for query in [*split.train, *split.validation]
    )

    print(
        f"Training on "
        f"{len(split.train) + len(split.validation)} queries / "
        f"{train_validation_candidates} candidates"
    )

if __name__ == "__main__":
    main()