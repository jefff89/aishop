from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Sequence

import numpy as np

from app.services.recommendation_ranking.recommendation import (
    ResolvedRankingPreferences,
)

from app.services.recommendation_ranking.ml.features import (
    build_product_features,
)


# ---------------------------------------------------------------------------
# Data structures
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class FeatureRow:
    """
    Features generated for one product in one recommendation query.

    The same product can appear in multiple queries and therefore
    have different preference-dependent features.
    """

    product_id: str
    features: dict[str, float]


@dataclass(frozen=True)
class FeatureMatrix:
    """
    Numeric feature matrix ready for an ML model.

    Attributes:
        values:
            2D numpy array with shape:

                (number_of_products, number_of_features)

        feature_names:
            Column names corresponding to `values`.

        product_ids:
            Product ID for every row in `values`.

    Example:

        values.shape == (10, 25)

        feature_names == [
            "product_price",
            "product_rating",
            ...
        ]

        product_ids == [
            "product-1",
            "product-2",
            ...
        ]
    """

    values: np.ndarray
    feature_names: list[str]
    product_ids: list[str]


# ---------------------------------------------------------------------------
# Product ID
# ---------------------------------------------------------------------------


def get_product_id(
    product: dict[str, Any],
) -> str:
    """
    Extract the product identifier.

    We keep this isolated because the API/product representation
    may evolve.
    """

    product_id = product.get("id")

    if product_id is None:
        raise ValueError(
            "Product is missing required 'id' field."
        )

    return str(product_id)


# ---------------------------------------------------------------------------
# Feature-name discovery
# ---------------------------------------------------------------------------


def collect_feature_names(
    rows: Sequence[FeatureRow],
) -> list[str]:
    """
    Collect the union of feature names across all rows.

    This is important for a heterogeneous catalog.

    Example:

        Product A:
            price
            ram
            storage

        Product B:
            price
            material
            size

    The resulting schema contains:

        price
        ram
        storage
        material
        size

    Missing features are filled with 0 when the matrix is built.

    Feature names are sorted to guarantee deterministic column order.
    """

    feature_names: set[str] = set()

    for row in rows:
        feature_names.update(row.features.keys())

    return sorted(feature_names)


# ---------------------------------------------------------------------------
# Feature matrix construction
# ---------------------------------------------------------------------------


def build_feature_matrix(
    rows: Sequence[FeatureRow],
) -> FeatureMatrix:
    """
    Convert feature dictionaries into a dense numeric matrix.

    Every row must represent one product/query example.

    Missing features are represented by 0.0.

    Returns:
        FeatureMatrix
    """

    feature_names = collect_feature_names(rows)

    product_ids = [
        row.product_id
        for row in rows
    ]

    # No rows.
    if not rows:
        return FeatureMatrix(
            values=np.empty(
                (0, 0),
                dtype=np.float32,
            ),
            feature_names=[],
            product_ids=[],
        )

    # No features.
    if not feature_names:
        return FeatureMatrix(
            values=np.empty(
                (len(rows), 0),
                dtype=np.float32,
            ),
            feature_names=[],
            product_ids=product_ids,
        )

    feature_index = {
        name: index
        for index, name in enumerate(feature_names)
    }

    matrix = np.zeros(
        (
            len(rows),
            len(feature_names),
        ),
        dtype=np.float32,
    )

    for row_index, row in enumerate(rows):
        for feature_name, value in row.features.items():
            column_index = feature_index[feature_name]

            matrix[
                row_index,
                column_index,
            ] = float(value)

    return FeatureMatrix(
        values=matrix,
        feature_names=feature_names,
        product_ids=product_ids,
    )


# ---------------------------------------------------------------------------
# Product → FeatureRow
# ---------------------------------------------------------------------------


def build_feature_rows(
    products: Sequence[dict[str, Any]],
    preferences: ResolvedRankingPreferences,
) -> list[FeatureRow]:
    """
    Build feature rows for a single recommendation query.

    Every product is transformed using the SAME resolved user
    preferences.

    This is important because the resulting rows represent:

        product × user preference

    rather than product properties alone.
    """

    rows: list[FeatureRow] = []

    for product in products:
        product_id = get_product_id(product)

        features = build_product_features(
            product=product,
            preferences=preferences,
        )

        rows.append(
            FeatureRow(
                product_id=product_id,
                features=features,
            )
        )

    return rows


# ---------------------------------------------------------------------------
# Main public API
# ---------------------------------------------------------------------------


def build_dataset_features(
    products: Sequence[dict[str, Any]],
    preferences: ResolvedRankingPreferences,
) -> FeatureMatrix:
    """
    Build an ML feature matrix for one recommendation query.

    Pipeline:

        products
            ↓
        build_feature_rows()
            ↓
        collect feature vocabulary
            ↓
        build_feature_matrix()
            ↓
        FeatureMatrix

    This function intentionally does NOT:

        - generate relevance labels
        - normalize features
        - train a model
        - rank products
        - calculate evaluation metrics

    Those responsibilities belong to later modules.
    """

    rows = build_feature_rows(
        products=products,
        preferences=preferences,
    )

    return build_feature_matrix(rows)

