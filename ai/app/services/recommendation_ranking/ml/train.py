from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence
import numpy as np

from app.services.recommendation_ranking.ml.dataset import (
    RankingDataset,
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.evaluate import (
    RankingMetrics,
    evaluate_model,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.split import (
    RankingQuerySplit,
)


@dataclass(frozen=True)
class RankingModelConfig:
    """
    Configuration for one LightGBM ranking experiment.
    """

    name: str
    n_estimators: int = 100
    learning_rate: float = 0.05
    num_leaves: int = 15
    max_depth: int = -1
    min_child_samples: int = 5
    random_state: int = 42


@dataclass(frozen=True)
class ModelSelectionResult:
    """
    Result of evaluating one candidate model on validation data.
    """

    config: RankingModelConfig
    model: MLRankingModel
    validation_metrics: RankingMetrics


@dataclass(frozen=True)
class TrainingResult:
    """
    Final result of the training/model-selection pipeline.
    """

    selected_config: RankingModelConfig
    selected_model: MLRankingModel
    validation_metrics: RankingMetrics
    test_metrics: RankingMetrics


def build_default_configs() -> list[RankingModelConfig]:
    """
    Small initial hyperparameter search space.

    Keep this intentionally small while the dataset is synthetic.
    """

    return [
        RankingModelConfig(
            name="baseline",
            n_estimators=100,
            learning_rate=0.05,
            num_leaves=15,
            max_depth=-1,
            min_child_samples=5,
        ),
        RankingModelConfig(
            name="more_leaves",
            n_estimators=100,
            learning_rate=0.05,
            num_leaves=31,
            max_depth=-1,
            min_child_samples=5,
        ),
        RankingModelConfig(
            name="more_regularized",
            n_estimators=100,
            learning_rate=0.05,
            num_leaves=15,
            max_depth=-1,
            min_child_samples=10,
        ),
    ]


def build_model(
    config: RankingModelConfig,
) -> MLRankingModel:
    """
    Construct an ML ranking model from a configuration.
    """

    return MLRankingModel(
        n_estimators=config.n_estimators,
        learning_rate=config.learning_rate,
        num_leaves=config.num_leaves,
        max_depth=config.max_depth,
        min_child_samples=config.min_child_samples,
        random_state=config.random_state,
    )


def select_model(
    *,
    train_dataset: RankingDataset,
    validation_dataset: RankingDataset,
    configs: Sequence[RankingModelConfig],
) -> ModelSelectionResult:
    """
    Train candidate models on the training set and select the model
    with the highest validation NDCG@5.

    The test set is intentionally not involved here.
    """

    if not configs:
        raise ValueError(
            "At least one model configuration is required"
        )

    results: list[ModelSelectionResult] = []

    for config in configs:
        print()
        print(
            f"Training candidate: {config.name}"
        )

        model = build_model(config)

        model.fit(train_dataset)

        validation_metrics = evaluate_model(
            model,
            validation_dataset,
        )

        print(
            f"Validation NDCG@5: "
            f"{validation_metrics.ndcg_at_5:.4f}"
        )

        results.append(
            ModelSelectionResult(
                config=config,
                model=model,
                validation_metrics=validation_metrics,
            )
        )
    print()
    print("=== MODEL SELECTION ===")

    for result in results:
        print(
            f"{result.config.name:<22}"
            f"NDCG@5={result.validation_metrics.ndcg_at_5:.4f} "
            f"NDCG@10={result.validation_metrics.ndcg_at_10:.4f}"
        )
    # NDCG@5 is the primary selection metric.
    #
    # Stable tie-breaking keeps results deterministic:
    # if two models have identical NDCG@5, preserve the order
    # in which configurations were supplied.
    best = max(
        results,
        key=lambda result: result.validation_metrics.ndcg_at_5,
    )

    print()
    print(
        f"Selected model: {best.config.name}"
    )

    print(
        f"Validation NDCG@5: "
        f"{best.validation_metrics.ndcg_at_5:.4f}"
    )

    return best


def train_and_evaluate(
    split: RankingQuerySplit,
    configs: list[RankingModelConfig] | None = None,
) -> TrainingResult:
    if not split.train:
        raise ValueError("Training split is empty.")

    if not split.validation:
        raise ValueError("Validation split is empty.")

    if not split.test:
        raise ValueError("Test split is empty.")
    
    if configs is None:
        configs = build_default_configs()

    # ---------------------------------------------------------
    # 1. Build training dataset and establish the feature schema
    # ---------------------------------------------------------
    train_dataset = build_multi_query_ranking_dataset(split.train)

    feature_names = train_dataset.feature_names

    # ---------------------------------------------------------
    # 2. Build validation/test using the TRAIN feature schema.
    #
    # This prevents validation/test from introducing features
    # that were not available when the model was trained.
    # ---------------------------------------------------------
    validation_dataset = build_multi_query_ranking_dataset(
        split.validation,
        feature_names=feature_names,
    )

    test_dataset = build_multi_query_ranking_dataset(
        split.test,
        feature_names=feature_names,
    )

    # ---------------------------------------------------------
    # 3. Model selection happens ONLY on train/validation.
    # ---------------------------------------------------------
    selection = select_model(
        train_dataset=train_dataset,
        validation_dataset=validation_dataset,
        configs=configs,
    )

    # ---------------------------------------------------------
    # 4. Combine train + validation.
    #
    # The test set is still completely untouched.
    # ---------------------------------------------------------
    train_validation_dataset = combine_ranking_datasets(
        train_dataset,
        validation_dataset,
    )

    # ---------------------------------------------------------
    # 5. Retrain the SELECTED configuration using all
    #    development data.
    # ---------------------------------------------------------
    final_model = build_model(selection.config)

    final_model.fit(train_validation_dataset)

    final_model.save(
        "models/ranking/ranking_model.txt",
    )

    # ---------------------------------------------------------
    # 6. Evaluate the final model exactly once on test.
    # ---------------------------------------------------------
    test_metrics = evaluate_model(
        final_model,
        test_dataset,
    )

    return TrainingResult(
        selected_config=selection.config,
        selected_model=final_model,
        validation_metrics=selection.validation_metrics,
        test_metrics=test_metrics,
    )

def combine_ranking_datasets(
    first: RankingDataset,
    second: RankingDataset,
) -> RankingDataset:
    if first.feature_names != second.feature_names:
        raise ValueError(
            "Cannot combine ranking datasets with different feature schemas."
        )

    return RankingDataset(
        values=np.vstack([
            first.values,
            second.values,
        ]),
        labels=np.concatenate([
            first.labels,
            second.labels,
        ]),
        feature_names=first.feature_names,
        product_ids=first.product_ids + second.product_ids,
        group_sizes=first.group_sizes + second.group_sizes,
    )