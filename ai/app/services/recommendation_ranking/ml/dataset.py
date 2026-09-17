from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Sequence, Iterable

import numpy as np

from app.services.recommendation_ranking.recommendation import (
    ResolvedRankingPreferences,
)

from app.services.recommendation_ranking.ml.features import (
    build_product_features,
)

from app.services.recommendation_ranking.ml.labels import (RankingLabels, build_relevance_labels)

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

@dataclass(frozen=True)
class RankingDataset:
    """
    Training data for a Learning-to-Rank model.

    `values` contains one row per candidate product.
    `labels` contains the relevance label for each row.
    `group_sizes` tells the ranking model where each query's
    candidate group begins and ends.
    """
    values: np.ndarray
    labels: np.ndarray
    feature_names: list[str]
    product_ids: list[str]
    group_sizes: list[int]


@dataclass(frozen=True)
class RankingQuery:
    products: list[dict[str, Any]]
    preferences: ResolvedRankingPreferences

def min_max_normalize(
    values: list[float],
    present: list[bool] | None = None,
) -> list[float]:
    """
    Normalize values to [0, 1] within the current candidate set.

    If `present` is provided, missing values are excluded from the
    min/max calculation and receive 0.0.

    If all present values are identical, present values receive 0.5.
    """
    if not values:
        return []

    if present is None:
        present = [True] * len(values)

    observed = [
        value
        for value, is_present in zip(values, present)
        if is_present
    ]

    if not observed:
        return [0.0] * len(values)

    minimum = min(observed)
    maximum = max(observed)

    if minimum == maximum:
        return [
            0.5 if is_present else 0.0
            for is_present in present
        ]

    return [
        (
            (value - minimum) / (maximum - minimum)
            if is_present
            else 0.0
        )
        for value, is_present in zip(values, present)
    ]

def add_candidate_relative_features(
    rows: Sequence[FeatureRow],
) -> list[FeatureRow]:
    """
    Add candidate-relative normalized versions of numeric features.

    Normalization is performed across the candidates belonging to the
    current query, not across the entire catalog.
    """
    if not rows:
        return []

    feature_names = collect_feature_names(rows)

    normalized_feature_names = [
        name
        for name in feature_names
        if (
            name.startswith("product_attribute_")
            and name.endswith("_numeric")
        )
        or name in {
            "product_price",
            "product_rating",
            "product_review_count",
            "product_popularity",
            "product_stock",
         
        }
        or (
            name.startswith("preference_")
            and name.endswith("_match")
        )
        or (
            name.startswith("universal_")
            and name.endswith("_match")
        )
    ]

    result: list[FeatureRow] = []

    for row in rows:
        result.append(
            FeatureRow(
                product_id=row.product_id,
                features=dict(row.features),
            )
        )

    for feature_name in normalized_feature_names:
        values = [
            row.features.get(feature_name, 0.0)
            for row in result
        ]

        presence_name = None

        if feature_name.startswith("product_attribute_"):
            attribute_name = feature_name[
                len("product_attribute_"):
                -len("_numeric")
            ]
            presence_name = (
                f"product_attribute_{attribute_name}_present"
            )

        elif feature_name.startswith("preference_"):
            attribute_name = feature_name[
                len("preference_"):
                -len("_match")
            ]
            presence_name = (
                f"preference_{attribute_name}_present"
            )

        elif feature_name.startswith("universal_"):
            preference_name = feature_name[
                len("universal_"):
                -len("_match")
            ]
            presence_name = (
                f"universal_{preference_name}_present"
            )

        present = None

        if presence_name is not None:
            present = [
                row.features.get(presence_name, 0.0) > 0
                for row in result
            ]

        normalized = min_max_normalize(
            values,
            present,
        )

        normalized_name = f"{feature_name}_relative"

        for row, value in zip(result, normalized):
            row.features[normalized_name] = value

    return result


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
    feature_names: Sequence[str] | None = None,
) -> FeatureMatrix:
    """
    Convert feature dictionaries into a dense numeric matrix.

    Every row must represent one product/query example.

    Missing features are represented by 0.0.

    Returns:
        FeatureMatrix
    """

    if feature_names is None:
        feature_names = collect_feature_names(rows)
    else:
        feature_names = list(feature_names)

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
            if feature_name not in feature_index:
                raise ValueError(
                    f"Unexpected feature '{feature_name}' "
                    "not present in the expected feature schema."
                )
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
    rows = add_candidate_relative_features(rows)

    return build_feature_matrix(rows)

def align_labels_with_features(
    feature_matrix: FeatureMatrix,
    labels: RankingLabels,
) -> np.ndarray:
    """
    Align relevance labels with FeatureMatrix rows using product IDs.
    """

    label_by_product_id = {
        candidate.product_id: candidate.label
        for candidate in labels.candidates
    }

    missing_labels = [
        product_id
        for product_id in feature_matrix.product_ids
        if product_id not in label_by_product_id
    ]

    if missing_labels:
        raise ValueError(
            "Missing relevance labels for products: "
            + ", ".join(missing_labels)
        )

    return np.asarray(
        [
            label_by_product_id[product_id]
            for product_id in feature_matrix.product_ids
        ],
        dtype=np.int32,
    )

def build_ranking_dataset(
    products: Sequence[dict[str, Any]],
    preferences: ResolvedRankingPreferences,
) -> RankingDataset:
    """
    Build one-query Learning-to-Rank dataset.

    Candidate-relative features are calculated within this candidate
    set. Relevance labels come from the deterministic ranking baseline.
    """

    feature_rows = build_feature_rows(
        products,
        preferences,
    )

    feature_rows = add_candidate_relative_features(
        feature_rows,
    )

    feature_matrix = build_feature_matrix(
        feature_rows,
    )

    ranking_labels = build_relevance_labels(
        products,
        preferences,
    )

    labels = align_labels_with_features(
        feature_matrix,
        ranking_labels,
    )

    return RankingDataset(
        values=feature_matrix.values,
        labels=labels,
        feature_names=feature_matrix.feature_names,
        product_ids=feature_matrix.product_ids,
        group_sizes=[ranking_labels.group_size],
    )

def build_multi_query_ranking_dataset(
    queries: Sequence[RankingQuery],
    feature_names: Sequence[str] | None = None,
) -> RankingDataset:
    all_rows: list[FeatureRow] = []
    all_labels: list[int] = []
    group_sizes: list[int] = []

    for query in queries:
        feature_rows = build_feature_rows(
            query.products,
            query.preferences,
        )

        # IMPORTANT:
        # Candidate-relative normalization happens
        # independently for this query.
        feature_rows = add_candidate_relative_features(
            feature_rows
        )

        feature_matrix = build_feature_matrix(feature_rows)

        ranking_labels = build_relevance_labels(
            query.products,
            query.preferences,
        )

        labels = align_labels_with_features(
            feature_matrix,
            ranking_labels,
        )

        all_rows.extend(feature_rows)
        all_labels.extend(labels.tolist())
        group_sizes.append(ranking_labels.group_size)

    combined_matrix = build_feature_matrix(
        all_rows,
        feature_names=feature_names,
    )
    
    return RankingDataset(
        values=combined_matrix.values,
        labels=np.asarray(all_labels, dtype=np.int32),
        feature_names=combined_matrix.feature_names,
        product_ids=combined_matrix.product_ids,
        group_sizes=group_sizes,
    )