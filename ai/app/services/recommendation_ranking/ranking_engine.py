from __future__ import annotations

from typing import Literal, Protocol

from app.services.recommendation_ranking.ml.inference import (
    rank_candidates_with_ml,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ranking import (
    rank_products,
)
from app.services.recommendation_ranking.recommendation import (
    ResolvedRankingPreferences,
)


RankingStrategy = Literal[
    "deterministic",
    "ml",
]


class RankingEngine(Protocol):
    def rank(
        self,
        products: list[dict],
        preferences: ResolvedRankingPreferences,
    ) -> list[dict]:
        ...


class DeterministicRankingEngine:
    """
    Ranking engine backed by the existing deterministic ranker.
    """

    def rank(
        self,
        products: list[dict],
        preferences: ResolvedRankingPreferences,
    ) -> list[dict]:
        return rank_products(
            products,
            preferences,
        )


class MLRankingEngine:
    """
    Ranking engine backed by the trained ML ranking model.
    """

    def __init__(
        self,
        model: MLRankingModel,
    ) -> None:
        self.model = model

    def rank(
        self,
        products: list[dict],
        preferences: ResolvedRankingPreferences,
    ) -> list[dict]:
        return rank_candidates_with_ml(
            products,
            preferences,
            self.model,
        )


def create_ranking_engine(
    strategy: RankingStrategy,
    model: MLRankingModel | None = None,
) -> RankingEngine:
    """
    Create the ranking engine requested by the application.
    """

    if strategy == "deterministic":
        return DeterministicRankingEngine()

    if strategy == "ml":
        if model is None:
            raise ValueError(
                "ML ranking strategy requires a trained model."
            )

        return MLRankingEngine(model)

    raise ValueError(
        f"Unsupported ranking strategy: {strategy}"
    )