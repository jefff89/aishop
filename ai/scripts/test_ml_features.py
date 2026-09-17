from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    ResolvedRankingPreferences,
    ResolvedAttributePreference,
    UniversalPreference,
)

from app.services.recommendation_ranking.ml.dataset import (
    build_feature_rows,
    build_feature_matrix,
    add_candidate_relative_features,
    build_dataset_features,
    build_ranking_dataset,
    build_multi_query_ranking_dataset
)

from app.services.recommendation_ranking.ml.labels import (
    build_relevance_labels,
)

from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)

from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)

products = [
    {
        "id": "phone-1",
        "price": 799,
        "rating": 4.7,
        "reviewCount": 1200,
        "attributes": {
            "ram": "12 GB",
            "storage": "256 GB",
        },
    },
    {
        "id": "phone-2",
        "price": 499,
        "rating": 4.4,
        "reviewCount": 800,
        "attributes": {
            "ram": "8 GB",
            "storage": "128 GB",
        },
    },
    {
        "id": "chair-1",
        "price": 149,
        "rating": 4.5,
        "reviewCount": 300,
        "attributes": {
            "material": "cotton",
            "size": "large",
        },
    },
]


preferences = ResolvedRankingPreferences(
    price=UniversalPreference(
        direction="prefer_low",
        importance="high",
    ),
    attributes=[
        ResolvedAttributePreference(
            source_attribute="ram",
            attribute="ram",
            direction="prefer_high",
            importance="high",
        ),
    ],
)


rows = build_feature_rows(
    products=products,
    preferences=preferences,
)


print("\n=== FEATURE ROWS ===")

for row in rows:
    print(f"\nProduct: {row.product_id}")

    for feature_name, value in row.features.items():
        print(f"  {feature_name}: {value}")

print("\n=== CANDIDATE RELATIVE FEATURES ===")

relative_rows = add_candidate_relative_features(rows)

for row in relative_rows:
    print(f"\nProduct: {row.product_id}")

    for name, value in row.features.items():
        if name.endswith("_relative"):
            print(f"  {name}: {value}")


print("\n=== DATASET FEATURE MATRIX ===")

dataset_matrix = build_dataset_features(
    products,
    preferences,
)

print("\nFeature names:")
for index, name in enumerate(dataset_matrix.feature_names):
    print(f"  {index}: {name}")

print("\nShape:")
print(dataset_matrix.values.shape)

matrix = build_feature_matrix(rows)


print("\n=== FEATURE MATRIX ===")

print("\nFeature names:")
for index, feature_name in enumerate(matrix.feature_names):
    print(f"  {index}: {feature_name}")


print("\nMatrix:")
print(matrix.values)


print("\nShape:")
print(matrix.values.shape)

print("\n=== RELEVANCE LABELS ===")

labels = build_relevance_labels(
    products,
    preferences,
)

for candidate in labels.candidates:
    print(
        f"  {candidate.product_id}: "
        f"label={candidate.label}"
    )

print(f"\nGroup size: {labels.group_size}")

print("\n=== RANKING DATASET ===")

dataset = build_ranking_dataset(
    products,
    preferences,
)

print("\nProduct IDs:")
print(dataset.product_ids)

print("\nLabels:")
print(dataset.labels)

print("\nGroup sizes:")
print(dataset.group_sizes)

print("\nFeature matrix shape:")
print(dataset.values.shape)

print("\nFeature count:")
print(len(dataset.feature_names))

print("=== ML RANKING MODEL ===")

queries = build_synthetic_ranking_queries(
    query_count=50,
    candidate_count=8,
)

dataset = build_multi_query_ranking_dataset(queries)

print("Shape:", dataset.values.shape)
print("Labels:", dataset.labels)
print("Groups:", dataset.group_sizes)

model = MLRankingModel(
    n_estimators=100,
    learning_rate=0.05,
    num_leaves=15,
    # min_child_samples=5,
)

model.fit(dataset)

print("\nPredictions:")

scores = model.predict(dataset.values)

for product_id, score in zip(dataset.product_ids, scores):
    print(f"  {product_id}: {score:.6f}")

print("\nFeature importance:")

for name, importance in zip(
    model.feature_names,
    model.model.feature_importances_,
):
    if importance > 0:
        print(f"  {name}: {importance}")