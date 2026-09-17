from __future__ import annotations

from dataclasses import dataclass
from math import log2
from typing import Sequence

import numpy as np

from app.services.recommendation_ranking.ml.dataset import RankingDataset, RankingQuery
from app.services.recommendation_ranking.ml.model import MLRankingModel

from app.services.recommendation_ranking.ranking import rank_products

@dataclass(frozen=True)
class RankingMetrics:
    ndcg_at_5: float
    ndcg_at_10: float
    mrr_at_5: float
    precision_at_5: float
    query_count: int


@dataclass(frozen=True)
class QueryEvaluation:
    query_index: int
    product_ids: list[str]
    labels: list[int]
    predictions: list[float]
    ranked_product_ids: list[str]


def dcg_at_k(relevances: Sequence[int], k: int) -> float:
    """
    Calculate Discounted Cumulative Gain at k.

    Higher relevance labels contribute more, while items lower
    in the ranking are discounted.
    """

    if k <= 0:
        return 0.0

    score = 0.0

    for rank, relevance in enumerate(relevances[:k], start=1):
        score += (2**relevance - 1) / log2(rank + 1)

    return score


def ndcg_at_k(
    relevances: Sequence[int],
    k: int,
) -> float:
    """
    Calculate Normalized Discounted Cumulative Gain at k.
    """

    if k <= 0 or not relevances:
        return 0.0

    actual_dcg = dcg_at_k(relevances, k)

    ideal_relevances = sorted(
        relevances,
        reverse=True,
    )

    ideal_dcg = dcg_at_k(ideal_relevances, k)

    if ideal_dcg == 0.0:
        return 0.0

    return actual_dcg / ideal_dcg


def mrr_at_k(
    relevances: Sequence[int],
    k: int,
) -> float:
    """
    Mean Reciprocal Rank for a single query.

    A candidate is considered relevant when relevance > 0.
    """

    if k <= 0:
        return 0.0

    for rank, relevance in enumerate(relevances[:k], start=1):
        if relevance > 0:
            return 1.0 / rank

    return 0.0


def precision_at_k(
    relevances: Sequence[int],
    k: int,
) -> float:
    """
    Precision@k for a single query.

    A candidate is considered relevant when relevance > 0.
    """

    if k <= 0:
        return 0.0

    top_k = relevances[:k]

    if not top_k:
        return 0.0

    relevant_count = sum(
        relevance > 0
        for relevance in top_k
    )

    return relevant_count / len(top_k)


def evaluate_query(
    *,
    query_index: int,
    product_ids: Sequence[str],
    labels: Sequence[int],
    predictions: Sequence[float],
) -> QueryEvaluation:
    """
    Evaluate one ranking query.

    `labels[i]` and `predictions[i]` must refer to the same product.
    """

    if not (
        len(product_ids)
        == len(labels)
        == len(predictions)
    ):
        raise ValueError(
            "product_ids, labels, and predictions "
            "must have the same length"
        )

    ranked_indices = sorted(
        range(len(predictions)),
        key=lambda index: predictions[index],
        reverse=True,
    )

    ranked_product_ids = [
        product_ids[index]
        for index in ranked_indices
    ]

    ranked_labels = [
        int(labels[index])
        for index in ranked_indices
    ]

    ranked_predictions = [
        float(predictions[index])
        for index in ranked_indices
    ]

    return QueryEvaluation(
        query_index=query_index,
        product_ids=list(product_ids),
        labels=list(labels),
        predictions=list(predictions),
        ranked_product_ids=ranked_product_ids,
    )


def evaluate_predictions(
    dataset: RankingDataset,
    predictions: Sequence[float],
) -> RankingMetrics:
    """
    Evaluate predictions against a grouped RankingDataset.

    IMPORTANT:
    Ranking is performed independently inside each query group.
    """

    predictions_array = np.asarray(
        predictions,
        dtype=np.float64,
    )

    if predictions_array.ndim != 1:
        raise ValueError(
            "predictions must be a 1-dimensional array"
        )

    if len(predictions_array) != len(dataset.labels):
        raise ValueError(
            "Number of predictions must match number of labels"
        )

    if sum(dataset.group_sizes) != len(dataset.labels):
        raise ValueError(
            "Sum of group_sizes must equal number of labels"
        )

    ndcg_5_scores: list[float] = []
    ndcg_10_scores: list[float] = []
    mrr_5_scores: list[float] = []
    precision_5_scores: list[float] = []

    offset = 0

    for group_size in dataset.group_sizes:
        group_end = offset + group_size

        group_labels = dataset.labels[offset:group_end]
        group_predictions = predictions_array[offset:group_end]

        ranked_indices = np.argsort(
            -group_predictions,
            kind="stable",
        )

        ranked_labels = [
            int(group_labels[index])
            for index in ranked_indices
        ]

        ndcg_5_scores.append(
            ndcg_at_k(ranked_labels, 5)
        )

        ndcg_10_scores.append(
            ndcg_at_k(ranked_labels, 10)
        )

        mrr_5_scores.append(
            mrr_at_k(ranked_labels, 5)
        )

        precision_5_scores.append(
            precision_at_k(ranked_labels, 5)
        )

        offset = group_end

    query_count = len(dataset.group_sizes)

    if query_count == 0:
        return RankingMetrics(
            ndcg_at_5=0.0,
            ndcg_at_10=0.0,
            mrr_at_5=0.0,
            precision_at_5=0.0,
            query_count=0,
        )

    return RankingMetrics(
        ndcg_at_5=float(np.mean(ndcg_5_scores)),
        ndcg_at_10=float(np.mean(ndcg_10_scores)),
        mrr_at_5=float(np.mean(mrr_5_scores)),
        precision_at_5=float(np.mean(precision_5_scores)),
        query_count=query_count,
    )


def evaluate_model(
    model: MLRankingModel,
    dataset: RankingDataset,
) -> RankingMetrics:
    """
    Run the trained ML ranking model and evaluate it.
    """

    values = model.align_dataset(dataset)
    predictions = model.predict(values)

    return evaluate_predictions(
        dataset,
        predictions,
    )


def evaluate_model_per_query(
    model: MLRankingModel,
    dataset: RankingDataset,
) -> list[QueryEvaluation]:
    """
    Return detailed ranking results for every query.

    Useful for debugging and inspecting individual recommendations.
    """

    values = model.align_dataset(dataset)
    predictions = model.predict(values)
    
    results: list[QueryEvaluation] = []

    offset = 0

    for query_index, group_size in enumerate(
        dataset.group_sizes
    ):
        group_end = offset + group_size

        product_ids = dataset.product_ids[
            offset:group_end
        ]

        labels = dataset.labels[
            offset:group_end
        ]

        group_predictions = predictions[
            offset:group_end
        ]

        result = evaluate_query(
            query_index=query_index,
            product_ids=product_ids,
            labels=labels,
            predictions=group_predictions,
        )

        results.append(result)

        offset = group_end

    return results


def print_metrics(metrics: RankingMetrics) -> None:
    """
    Print ranking metrics in a readable format.
    """

    print()
    print("=== ML RANKING EVALUATION ===")
    print(f"Queries:       {metrics.query_count}")
    print(f"NDCG@5:        {metrics.ndcg_at_5:.4f}")
    print(f"NDCG@10:       {metrics.ndcg_at_10:.4f}")
    print(f"MRR@5:         {metrics.mrr_at_5:.4f}")
    print(f"Precision@5:   {metrics.precision_at_5:.4f}")


def evaluate_deterministic_baseline(
    queries: Sequence[RankingQuery],
) -> RankingMetrics:
    """
    Evaluate the deterministic ranker against its own pseudo-labels.
    """

    ndcg_5_scores: list[float] = []
    ndcg_10_scores: list[float] = []
    mrr_5_scores: list[float] = []
    precision_5_scores: list[float] = []

    for query in queries:
        ranked_products = rank_products(
            query.products,
            query.preferences,
        )

        ranked_labels = [
            3 if rank == 0
            else 2 if rank == 1
            else 1 if rank == 2
            else 0
            for rank in range(len(ranked_products))
        ]

        ndcg_5_scores.append(
            ndcg_at_k(ranked_labels, 5)
        )

        ndcg_10_scores.append(
            ndcg_at_k(ranked_labels, 10)
        )

        mrr_5_scores.append(
            mrr_at_k(ranked_labels, 5)
        )

        precision_5_scores.append(
            precision_at_k(ranked_labels, 5)
        )

    query_count = len(queries)

    if query_count == 0:
        return RankingMetrics(
            ndcg_at_5=0.0,
            ndcg_at_10=0.0,
            mrr_at_5=0.0,
            precision_at_5=0.0,
            query_count=0,
        )

    return RankingMetrics(
        ndcg_at_5=float(np.mean(ndcg_5_scores)),
        ndcg_at_10=float(np.mean(ndcg_10_scores)),
        mrr_at_5=float(np.mean(mrr_5_scores)),
        precision_at_5=float(np.mean(precision_5_scores)),
        query_count=query_count,
    )


def print_comparison(
    baseline: RankingMetrics,
    ml: RankingMetrics,
) -> None:
    """
    Print deterministic baseline vs ML ranking metrics.
    """

    print()
    print("=== RANKING COMPARISON ===")

    print(
        f"{'Metric':<15}"
        f"{'Baseline':>12}"
        f"{'LightGBM':>12}"
    )

    print("-" * 39)

    print(
        f"{'NDCG@5':<15}"
        f"{baseline.ndcg_at_5:>12.4f}"
        f"{ml.ndcg_at_5:>12.4f}"
    )

    print(
        f"{'NDCG@10':<15}"
        f"{baseline.ndcg_at_10:>12.4f}"
        f"{ml.ndcg_at_10:>12.4f}"
    )

    print(
        f"{'MRR@5':<15}"
        f"{baseline.mrr_at_5:>12.4f}"
        f"{ml.mrr_at_5:>12.4f}"
    )

    print(
        f"{'Precision@5':<15}"
        f"{baseline.precision_at_5:>12.4f}"
        f"{ml.precision_at_5:>12.4f}"
    )