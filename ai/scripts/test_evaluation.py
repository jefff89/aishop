from app.services.recommendation_ranking.ml.dataset import (
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.evaluate import (
    evaluate_model,
    evaluate_model_per_query,
    print_comparison,
    print_metrics,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.split import (
    split_ranking_queries,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)


def main():
    # ---------------------------------------------------------
    # 1. Generate ranking queries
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
    print("Train:", len(split.train))
    print("Validation:", len(split.validation))
    print("Test:", len(split.test))

    # ---------------------------------------------------------
    # 3. Build one dataset per split
    # ---------------------------------------------------------

    train_dataset = build_multi_query_ranking_dataset(
        split.train
    )

    validation_dataset = build_multi_query_ranking_dataset(
        split.validation
    )

    test_dataset = build_multi_query_ranking_dataset(
        split.test
    )

    print()
    print("=== DATASET SHAPES ===")
    print(
        "Train:",
        train_dataset.values.shape,
    )
    print(
        "Validation:",
        validation_dataset.values.shape,
    )
    print(
        "Test:",
        test_dataset.values.shape,
    )

    # ---------------------------------------------------------
    # 4. Train only on TRAIN
    # ---------------------------------------------------------

    model = MLRankingModel(
        n_estimators=100,
        learning_rate=0.05,
        num_leaves=15,
        max_depth=-1,
        random_state=42,
        # min_child_samples=5,
    )

    model.fit(train_dataset)

    # ---------------------------------------------------------
    # 5. Evaluate validation
    # ---------------------------------------------------------

    validation_metrics = evaluate_model(
        model,
        validation_dataset,
    )

    print()
    print("=== VALIDATION ===")
    print_metrics(validation_metrics)

    # ---------------------------------------------------------
    # 6. Evaluate TEST
    # ---------------------------------------------------------

    test_metrics = evaluate_model(
        model,
        test_dataset,
    )

    print()
    print("=== TEST ===")
    print_metrics(test_metrics)

    # ---------------------------------------------------------
    # 7. Inspect test rankings
    # ---------------------------------------------------------

    test_results = evaluate_model_per_query(
        model,
        test_dataset,
    )

    print()
    print("=== SAMPLE TEST RANKINGS ===")

    for result in test_results[:3]:
        print()
        print(f"Query {result.query_index}")
        print(
            "Ranking:",
            result.ranked_product_ids,
        )


if __name__ == "__main__":
    main()