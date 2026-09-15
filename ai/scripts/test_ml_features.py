from app.services.recommendation_ranking.recommendation import (
    AttributePreference,
    ResolvedRankingPreferences,
    ResolvedAttributePreference,
    UniversalPreference,
)

from app.services.recommendation_ranking.ml.dataset import (
    build_feature_rows,
    build_feature_matrix,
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


matrix = build_feature_matrix(rows)


print("\n=== FEATURE MATRIX ===")

print("\nFeature names:")
for index, feature_name in enumerate(matrix.feature_names):
    print(f"  {index}: {feature_name}")


print("\nMatrix:")
print(matrix.values)


print("\nShape:")
print(matrix.values.shape)

