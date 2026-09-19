from __future__ import annotations
from dataclasses import dataclass
from typing import Literal, Protocol

from app.services.recommendation_ranking.ml.inference import (
    MLRankedProduct,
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

@dataclass
@dataclass
class RankingDiagnosticEntry:
    rank: int
    product_id: str
    product_name: str
    score: float | None = None


@dataclass
class RankingDiagnostics:
    strategy: RankingStrategy
    candidates: list[RankingDiagnosticEntry]


@dataclass
class RankingResult:
    ranked_products: list[dict]
    diagnostics: RankingDiagnostics


class RankingEngine(Protocol):
    def rank(
        self,
        products: list[dict],
        preferences: ResolvedRankingPreferences,
    ) -> RankingResult:
        ...


class DeterministicRankingEngine:
    def rank(
        self,
        products: list[dict],
        preferences: ResolvedRankingPreferences,
    ) -> RankingResult:
        ranked_products = rank_products(
            products,
            preferences,
        )

        diagnostics = RankingDiagnostics(
            strategy="deterministic",
            candidates=[
                RankingDiagnosticEntry(
                    rank=index,
                    product_id=str(product["id"]),
                    product_name=str(
                        product.get(
                            "name",
                            product["id"],
                        )
                    ),
                    score=product.get("recommendationScore"),
                )
                for index, product in enumerate(
                    ranked_products,
                    start=1,
                )
            ],
        )

        return RankingResult(
            ranked_products=ranked_products,
            diagnostics=diagnostics,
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
    ) -> RankingResult:
        ml_ranked_products = rank_candidates_with_ml(
            products,
            preferences,
            self.model,
        )

        ranked_products = [
            item.product
            for item in ml_ranked_products
        ]

        diagnostics = RankingDiagnostics(
            strategy="ml",
            candidates=[
                RankingDiagnosticEntry(
                    rank=index,
                    product_id=str(
                        item.product["id"]
                    ),
                    product_name=str(
                        item.product.get(
                            "name",
                            item.product["id"],
                        )
                    ),
                    score=item.score,
                )
                for index, item in enumerate(
                    ml_ranked_products,
                    start=1,
                )
            ],
        )

        return RankingResult(
            ranked_products=ranked_products,
            diagnostics=diagnostics,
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