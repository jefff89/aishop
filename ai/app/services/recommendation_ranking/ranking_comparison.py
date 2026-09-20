from __future__ import annotations

from dataclasses import dataclass

from app.services.recommendation_ranking.ranking_engine import (
    RankingEngine,
)

from app.services.recommendation_ranking.recommendation import (
    ResolvedRankingPreferences,
)


@dataclass
class RankingComparisonEntry:
    product_id: str
    product_name: str
    deterministic_rank: int | None
    ml_rank: int | None
    deterministic_score: float | None
    ml_score: float | None


@dataclass
class RankingComparison:
    candidates: list[RankingComparisonEntry]


def compare_rankings(
    products: list[dict],
    preferences: ResolvedRankingPreferences,
    deterministic_engine: RankingEngine,
    ml_engine: RankingEngine,
) -> RankingComparison:
    deterministic_result = deterministic_engine.rank(
        products,
        preferences,
    )

    ml_result = ml_engine.rank(
        products,
        preferences,
    )

    deterministic_by_id = {
        candidate.product_id: candidate
        for candidate in deterministic_result.diagnostics.candidates
    }

    ml_by_id = {
        candidate.product_id: candidate
        for candidate in ml_result.diagnostics.candidates
    }


    entries: list[RankingComparisonEntry] = []

    for product in products:
        product_id = str(product["id"])

        deterministic_candidate = deterministic_by_id.get(
            product_id
        )

        ml_candidate = ml_by_id.get(
            product_id
        )

        entries.append(
            RankingComparisonEntry(
                product_id=product_id,
                product_name=str(
                    product.get(
                        "name",
                        product_id,
                    )
                ),
                deterministic_rank=(
                    deterministic_candidate.rank
                    if deterministic_candidate
                    else None
                ),
                ml_rank=(
                    ml_candidate.rank
                    if ml_candidate
                    else None
                ),
                deterministic_score=(
                    deterministic_candidate.score
                    if deterministic_candidate
                    else None
                ),
                ml_score=(
                    ml_candidate.score
                    if ml_candidate
                    else None
                ),
            )
        )

    entries.sort(
        key=lambda entry: (
            entry.deterministic_rank
            if entry.deterministic_rank is not None
            else float("inf")
        )
    )

    return RankingComparison(
        candidates=entries,
    )