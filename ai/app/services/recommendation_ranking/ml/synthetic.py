from __future__ import annotations

from dataclasses import dataclass
import random
from typing import Any

from app.services.recommendation_ranking.ml.dataset import RankingQuery
from app.services.recommendation_ranking.recommendation import (
    ResolvedAttributePreference,
    ResolvedRankingPreferences,
    UniversalPreference,
)


@dataclass(frozen=True)
class SyntheticProductTemplate:
    """Base product from which synthetic catalog items are generated."""

    product_id: str
    price: float
    rating: float
    review_count: int
    popularity: float
    attributes: dict[str, Any]


def make_product(
    product_id: str,
    *,
    price: float,
    rating: float,
    review_count: int,
    popularity: float,
    **attributes: Any,
) -> dict[str, Any]:
    return {
        "id": product_id,
        "price": price,
        "rating": rating,
        "reviewCount": review_count,
        "popularity": popularity,
        "attributes": attributes,
    }


def build_base_products() -> list[SyntheticProductTemplate]:
    """
    Base catalog used to generate synthetic query candidate sets.

    The attributes intentionally use generic product characteristics
    supported by the recommendation ranking system rather than
    introducing a phone-specific feature schema.
    """

    return [
        SyntheticProductTemplate(
            product_id="product-01",
            price=299,
            rating=4.1,
            review_count=120,
            popularity=0.35,
            attributes={
                "ram": "8 GB",
                "storage": "128 GB",
                "weight": "0.80 kg",
                "battery": "4000 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-02",
            price=399,
            rating=4.5,
            review_count=420,
            popularity=0.65,
            attributes={
                "ram": "12 GB",
                "storage": "256 GB",
                "weight": "0.78 kg",
                "battery": "4500 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-03",
            price=499,
            rating=4.7,
            review_count=850,
            popularity=0.90,
            attributes={
                "ram": "16 GB",
                "storage": "512 GB",
                "weight": "0.82 kg",
                "battery": "5000 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-04",
            price=249,
            rating=3.9,
            review_count=80,
            popularity=0.25,
            attributes={
                "ram": "6 GB",
                "storage": "128 GB",
                "weight": "0.85 kg",
                "battery": "4200 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-05",
            price=449,
            rating=4.4,
            review_count=300,
            popularity=0.55,
            attributes={
                "ram": "12 GB",
                "storage": "256 GB",
                "weight": "0.70 kg",
                "battery": "4800 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-06",
            price=599,
            rating=4.8,
            review_count=1200,
            popularity=0.95,
            attributes={
                "ram": "16 GB",
                "storage": "512 GB",
                "weight": "0.75 kg",
                "battery": "5200 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-07",
            price=329,
            rating=4.2,
            review_count=180,
            popularity=0.40,
            attributes={
                "ram": "8 GB",
                "storage": "256 GB",
                "weight": "0.90 kg",
                "battery": "5000 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-08",
            price=699,
            rating=4.9,
            review_count=2000,
            popularity=0.99,
            attributes={
                "ram": "16 GB",
                "storage": "1024 GB",
                "weight": "0.72 kg",
                "battery": "5500 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-09",
            price=279,
            rating=4.0,
            review_count=100,
            popularity=0.30,
            attributes={
                "ram": "8 GB",
                "storage": "128 GB",
                "weight": "0.68 kg",
                "battery": "4300 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-10",
            price=529,
            rating=4.6,
            review_count=700,
            popularity=0.82,
            attributes={
                "ram": "12 GB",
                "storage": "512 GB",
                "weight": "0.74 kg",
                "battery": "5100 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-11",
            price=379,
            rating=4.3,
            review_count=250,
            popularity=0.48,
            attributes={
                "ram": "8 GB",
                "storage": "256 GB",
                "weight": "0.77 kg",
                "battery": "4700 mAh",
            },
        ),
        SyntheticProductTemplate(
            product_id="product-12",
            price=649,
            rating=4.7,
            review_count=1100,
            popularity=0.92,
            attributes={
                "ram": "16 GB",
                "storage": "1024 GB",
                "weight": "0.79 kg",
                "battery": "5300 mAh",
            },
        ),
]


def materialize_product(
    template: SyntheticProductTemplate,
    query_index: int,
) -> dict[str, Any]:
    """
    Create a query-specific product instance.

    IDs are unique across query groups so that the resulting training
    dataset can safely identify every candidate row.
    """

    return make_product(
        f"q{query_index:02d}-{template.product_id}",
        price=template.price,
        rating=template.rating,
        review_count=template.review_count,
        popularity=template.popularity,
        **template.attributes,
    )


def build_candidate_set(
    templates: list[SyntheticProductTemplate],
    query_index: int,
    *,
    candidate_count: int = 8,
) -> list[dict[str, Any]]:
    """
    Build one candidate set.

    Different queries receive different subsets of the synthetic catalog.
    """

    start = (query_index * 3) % len(templates)

    selected = [
        templates[(start + offset) % len(templates)]
        for offset in range(candidate_count)
    ]

    return [
        materialize_product(template, query_index)
        for template in selected
    ]


def make_attribute_preference(
    attribute: str,
    direction: str,
    importance: str,
) -> ResolvedAttributePreference:
    return ResolvedAttributePreference(
        source_attribute=attribute,
        attribute=attribute,
        direction=direction,
        importance=importance,
    )


def build_preference_templates() -> list[ResolvedRankingPreferences]:
    """
    Different ranking intents used to generate the synthetic queries.

    These represent preference patterns, not hard filters.
    """

    return [
        ResolvedRankingPreferences(
            price=UniversalPreference(
                direction="prefer_low",
                importance="high",
            ),
            rating=UniversalPreference(
                direction="prefer_high",
                importance="medium",
            ),
        ),

        ResolvedRankingPreferences(
            price=UniversalPreference(
                direction="prefer_low",
                importance="high",
            ),
            attributes=[
                make_attribute_preference(
                    "ram",
                    "prefer_high",
                    "high",
                ),
            ],
        ),

        ResolvedRankingPreferences(
            rating=UniversalPreference(
                direction="prefer_high",
                importance="high",
            ),
            attributes=[
                make_attribute_preference(
                    "storage",
                    "prefer_high",
                    "high",
                ),
            ],
        ),

        ResolvedRankingPreferences(
            attributes=[
                make_attribute_preference(
                    "weight",
                    "prefer_low",
                    "high",
                ),
                make_attribute_preference(
                    "battery",
                    "prefer_high",
                    "medium",
                ),
            ],
        ),

        ResolvedRankingPreferences(
            price=UniversalPreference(
                direction="prefer_low",
                importance="high",
            ),
            attributes=[
                make_attribute_preference(
                    "weight",
                    "prefer_low",
                    "medium",
                ),
            ],
        ),

        ResolvedRankingPreferences(
            rating=UniversalPreference(
                direction="prefer_high",
                importance="high",
            ),
            attributes=[
                make_attribute_preference(
                    "ram",
                    "prefer_high",
                    "medium",
                ),
            ],
        ),

        ResolvedRankingPreferences(
            attributes=[
                make_attribute_preference(
                    "battery",
                    "prefer_high",
                    "high",
                ),
            ],
        ),

        ResolvedRankingPreferences(
            price=UniversalPreference(
                direction="prefer_low",
                importance="medium",
            ),
            rating=UniversalPreference(
                direction="prefer_high",
                importance="high",
            ),
            attributes=[
                make_attribute_preference(
                    "storage",
                    "prefer_high",
                    "medium",
                ),
            ],
        ),
    ]


def build_synthetic_ranking_queries(
    *,
    query_count: int = 50,
    candidate_count: int = 8,
    seed: int = 42,
) -> list[RankingQuery]:
    """
    Generate synthetic Learning-to-Rank query groups.

    Default:
        50 queries × 8 candidates = 400 rows
    """

    if query_count <= 0:
        raise ValueError("query_count must be greater than zero")

    if candidate_count <= 0:
        raise ValueError("candidate_count must be greater than zero")

    templates = build_base_products()

    if candidate_count > len(templates):
        raise ValueError(
            "candidate_count cannot exceed the number of "
            "synthetic product templates"
        )

    preference_templates = build_preference_templates()

    rng = random.Random(seed)

    queries: list[RankingQuery] = []

    for query_index in range(query_count):
        products = build_candidate_set(
            templates,
            query_index,
            candidate_count=candidate_count,
        )

        preferences = preference_templates[
            query_index % len(preference_templates)
        ]

        # Occasionally use a different preference template so the
        # distribution is not perfectly periodic.
        if query_index >= len(preference_templates):
            if rng.random() < 0.25:
                preferences = rng.choice(preference_templates)

        queries.append(
            RankingQuery(
                products=products,
                preferences=preferences,
            )
        )

    return queries

