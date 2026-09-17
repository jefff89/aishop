from __future__ import annotations

from dataclasses import dataclass
import random
from typing import Sequence

from app.services.recommendation_ranking.ml.dataset import RankingQuery


@dataclass(frozen=True)
class RankingQuerySplit:
    train: list[RankingQuery]
    validation: list[RankingQuery]
    test: list[RankingQuery]


def split_ranking_queries(
    queries: Sequence[RankingQuery],
    *,
    train_ratio: float = 0.70,
    validation_ratio: float = 0.15,
    test_ratio: float = 0.15,
    seed: int = 42,
) -> RankingQuerySplit:
    """
    Split ranking queries into train/validation/test sets.

    Splitting happens at the query level so all candidates belonging
    to one ranking problem remain in the same split.
    """

    if not queries:
        raise ValueError(
            "Cannot split an empty query collection"
        )

    if train_ratio <= 0:
        raise ValueError("train_ratio must be > 0")

    if validation_ratio < 0:
        raise ValueError(
            "validation_ratio must be >= 0"
        )

    if test_ratio < 0:
        raise ValueError(
            "test_ratio must be >= 0"
        )

    total_ratio = (
        train_ratio
        + validation_ratio
        + test_ratio
    )

    if abs(total_ratio - 1.0) > 1e-9:
        raise ValueError(
            "train_ratio + validation_ratio + "
            "test_ratio must equal 1.0"
        )

    query_list = list(queries)

    rng = random.Random(seed)
    rng.shuffle(query_list)

    query_count = len(query_list)

    train_count = int(
        query_count * train_ratio
    )

    validation_count = int(
        query_count * validation_ratio
    )

    # Give any rounding remainder to test.
    test_count = (
        query_count
        - train_count
        - validation_count
    )

    if train_count == 0:
        raise ValueError(
            "Training split would contain zero queries"
        )

    if validation_ratio > 0 and validation_count == 0:
        raise ValueError(
            "Validation split would contain zero queries"
        )

    if test_ratio > 0 and test_count == 0:
        raise ValueError(
            "Test split would contain zero queries"
        )

    train_end = train_count
    validation_end = (
        train_count + validation_count
    )

    return RankingQuerySplit(
        train=query_list[:train_end],
        validation=query_list[
            train_end:validation_end
        ],
        test=query_list[validation_end:],
    )