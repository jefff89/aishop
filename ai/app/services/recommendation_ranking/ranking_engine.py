from __future__ import annotations
from dataclasses import dataclass, field
from typing import Any, Literal, Protocol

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
class RankingDiagnosticEntry:
    rank: int
    product_id: str
    product_name: str
    score: float | None = None
    reasons: list[str] = field(default_factory=list)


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


def build_diagnostic_reasons(
    product: dict,
) -> list[str]:
    """
    Build human-readable ranking reasons for one candidate.

    Reasons are derived from the score data the deterministic ranker
    already computes, so they stay consistent with the actual ranking.
    """

    factor_scores: dict[str, Any] = {}

    factor_scores.update(
        product.get("scoreBreakdown") or {}
    )

    factor_scores.update(
        product.get("attributeScores") or {}
    )

    reasons: list[str] = []

    for name, value in factor_scores.items():
        if value is None:
            continue

        reasons.append(
            f"{name}={round(float(value), 3)}"
        )

    return reasons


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
                    reasons=build_diagnostic_reasons(
                        product
                    ),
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
                    reasons=build_diagnostic_reasons(
                        item.product
                    ),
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