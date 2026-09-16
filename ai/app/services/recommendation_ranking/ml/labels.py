from dataclasses import dataclass
from typing import Any, Sequence

from app.services.recommendation_ranking.ranking import rank_products
from app.services.recommendation_ranking.recommendation import (
    ResolvedRankingPreferences,
)


@dataclass(frozen=True)
class LabeledCandidate:
    product_id: str
    label: int


@dataclass(frozen=True)
class RankingLabels:
    candidates: list[LabeledCandidate]
    group_size: int


def get_product_id(product: dict[str, Any]) -> str:
    product_id = product.get("id")

    if product_id is None:
        raise ValueError("Product is missing required 'id' field")

    return str(product_id)

def rank_to_relevance_label(rank: int) -> int:
    """
    Convert a zero-based ranking position into a graded relevance label.

    0 -> 3
    1 -> 2
    2 -> 1
    3+ -> 0
    """
    if rank == 0:
        return 3

    if rank == 1:
        return 2

    if rank == 2:
        return 1

    return 0


def build_relevance_labels(
    products: Sequence[dict[str, Any]],
    preferences: ResolvedRankingPreferences,
) -> RankingLabels:
    """
    Generate initial pseudo-labels from the deterministic ranking baseline.

    Labels are assigned from the deterministic ranking order:

        best candidate  -> 3
        second          -> 2
        third           -> 1
        remaining       -> 0

    These are pseudo-labels for validating the ML ranking pipeline,
    not ground-truth user relevance labels.
    """
    if not products:
        return RankingLabels(
            candidates=[],
            group_size=0,
        )

    ranked_products = rank_products(
        products,
        preferences,
    )

    total = len(ranked_products)

    candidates: list[LabeledCandidate] = []

    for index, product in enumerate(ranked_products):
        product_id = get_product_id(product)

        candidates.append(
            LabeledCandidate(
                product_id=product_id,
                label=rank_to_relevance_label(index),
            )
        )

    return RankingLabels(
        candidates=candidates,
        group_size=len(candidates),
    )