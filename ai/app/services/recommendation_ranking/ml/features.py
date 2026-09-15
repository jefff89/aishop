from __future__ import annotations

from typing import Any

from app.services.recommendation_ranking.recommendation import (
    PreferenceDirection,
    PreferenceImportance,
    ResolvedRankingPreferences,
)


# ---------------------------------------------------------------------------
# Feature configuration
# ---------------------------------------------------------------------------

IMPORTANCE_VALUE: dict[PreferenceImportance, float] = {
    "low": 0.33,
    "medium": 0.66,
    "high": 1.0,
}

DIRECTION_VALUE: dict[PreferenceDirection, float] = {
    "prefer_low": -1.0,
    "prefer_high": 1.0,
    "prefer_value": 0.0,
}


# These fields are available across the shop and are not category-specific.
#
# Product-specific attributes must NOT be added here.
#
# Examples of category-specific attributes:
#   phones       -> ram, camera, battery
#   clothing     -> size, material, fit
#   appliances   -> wattage, capacity, voltage
#   furniture    -> width, height, material
#
# Those attributes are handled dynamically through product["attributes"].
UNIVERSAL_PRODUCT_FIELDS = {
    "price",
    "rating",
    "reviewCount",
    "popularity",
    "totalStock",
}


# ---------------------------------------------------------------------------
# Basic helpers
# ---------------------------------------------------------------------------


def to_float(value: Any) -> float | None:
    """
    Safely convert a value into a float.

    Examples:
        16          -> 16.0
        "16"        -> 16.0
        "16 GB"     -> 16.0
        "5000 mAh"  -> 5000.0
        "cotton"    -> None
        None        -> None
    """

    if value is None:
        return None

    if isinstance(value, bool):
        return None

    if isinstance(value, (int, float)):
        return float(value)

    if isinstance(value, str):
        value = value.strip()

        if not value:
            return None

        number = ""

        for char in value:
            if char.isdigit() or char in ".-":
                number += char
            elif number:
                break

        try:
            return float(number)
        except ValueError:
            return None

    return None


def get_product_attributes(
    product: dict[str, Any],
) -> dict[str, Any]:
    """
    Return the dynamic product attributes.

    Product-specific attributes are expected to live inside
    `product["attributes"]`.

    This keeps the feature layer independent of product category.
    """

    attributes = product.get("attributes")

    if isinstance(attributes, dict):
        return attributes

    return {}


def get_product_value(
    product: dict[str, Any],
    attribute: str,
) -> Any:
    """
    Get a product attribute.

    Universal product fields are usually top-level fields,
    while category-specific attributes live inside `attributes`.

    Supporting both locations makes the feature builder tolerant
    of the current API representation.
    """

    if attribute in product:
        return product[attribute]

    attributes = get_product_attributes(product)

    return attributes.get(attribute)


def normalize_attribute_name(attribute: str) -> str:
    """
    Convert an attribute name into a safe feature-name component.

    Examples:
        "screen size" -> "screen_size"
        "Battery Life" -> "battery_life"
    """

    return (
        attribute
        .strip()
        .lower()
        .replace(" ", "_")
        .replace("-", "_")
    )


# ---------------------------------------------------------------------------
# Universal product features
# ---------------------------------------------------------------------------


def extract_product_features(
    product: dict[str, Any],
) -> dict[str, float]:
    """
    Extract category-independent product features.

    These features describe the product itself and do not depend
    on the user's preferences.

    Category-specific attributes are intentionally NOT extracted
    here because their names and meanings vary across the catalog.
    """

    features: dict[str, float] = {}

    # -----------------------------------------------------------------------
    # Price
    # -----------------------------------------------------------------------

    price = to_float(
        get_product_value(product, "price")
    )

    if price is not None:
        features["product_price"] = price

    # -----------------------------------------------------------------------
    # Rating
    # -----------------------------------------------------------------------

    rating = to_float(
        get_product_value(product, "rating")
    )

    if rating is not None:
        features["product_rating"] = rating

    # -----------------------------------------------------------------------
    # Review count
    # -----------------------------------------------------------------------

    review_count = to_float(
        get_product_value(product, "reviewCount")
    )

    if review_count is not None:
        features["product_review_count"] = review_count

    # -----------------------------------------------------------------------
    # Popularity
    # -----------------------------------------------------------------------

    popularity = to_float(
        get_product_value(product, "popularity")
    )

    if popularity is not None:
        features["product_popularity"] = popularity

    # -----------------------------------------------------------------------
    # Stock
    # -----------------------------------------------------------------------

    stock = to_float(
        get_product_value(product, "totalStock")
    )

    if stock is not None:
        features["product_stock"] = stock

    return features


# ---------------------------------------------------------------------------
# Dynamic catalog attributes
# ---------------------------------------------------------------------------


def extract_attribute_features(
    product: dict[str, Any],
) -> dict[str, float]:
    """
    Extract generic features for product attributes.

    We do not assume any particular product category.

    Numeric attributes are represented by their numeric value.

    Categorical attributes are represented using a presence feature
    rather than attempting to convert their values into arbitrary
    numbers.

    Example:

        {
            "attributes": {
                "ram": "16 GB",
                "color": "black",
                "material": "cotton"
            }
        }

    produces features conceptually like:

        product_attribute_ram_numeric = 16
        product_attribute_ram_present = 1
        product_attribute_color_present = 1
        product_attribute_material_present = 1

    The actual categorical value is handled through preference
    interaction features rather than assigning arbitrary numbers
    such as:

        black = 1
        white = 2
        red = 3

    because those numbers would incorrectly imply an ordering.
    """

    features: dict[str, float] = {}

    attributes = get_product_attributes(product)

    for attribute, value in attributes.items():
        attribute_name = normalize_attribute_name(
            str(attribute)
        )

        if not attribute_name:
            continue

        # Attribute exists on this product.
        features[
            f"product_attribute_{attribute_name}_present"
        ] = 1.0

        # If the attribute is numeric, expose its numeric value.
        numeric_value = to_float(value)

        if numeric_value is not None:
            features[
                f"product_attribute_{attribute_name}_numeric"
            ] = numeric_value

    return features


# ---------------------------------------------------------------------------
# Preference matching
# ---------------------------------------------------------------------------


def categorical_match(
    product_value: Any,
    preferred_value: Any,
) -> float:
    """
    Calculate a simple categorical match.

    Returns:

        1.0 -> exact match
        0.0 -> no match / missing value

    Matching is case-insensitive for strings.
    """

    if product_value is None or preferred_value is None:
        return 0.0

    product_text = str(product_value).strip().lower()
    preferred_text = str(preferred_value).strip().lower()

    if not product_text or not preferred_text:
        return 0.0

    return 1.0 if product_text == preferred_text else 0.0


def numeric_direction_signal(
    product_value: float,
    direction: PreferenceDirection,
    preference_value: float | None = None,
) -> float:
    """
    Produce a raw directional signal for a numeric attribute.

    IMPORTANT:
    This is intentionally NOT normalized.

    Candidate-relative normalization belongs in dataset.py.

    prefer_high:
        positive product value

    prefer_low:
        negative product value

    prefer_value:
        negative distance from requested value
    """

    if direction == "prefer_high":
        return product_value

    if direction == "prefer_low":
        return -product_value

    if direction == "prefer_value":
        if preference_value is None:
            return 0.0

        return -abs(product_value - preference_value)

    return 0.0


def calculate_preference_match(
    product_value: Any,
    direction: PreferenceDirection,
    preference_value: Any,
) -> float:
    """
    Calculate a raw preference-match signal.

    Numeric values:
        directional numeric signal

    Categorical values:
        exact categorical match

    Missing values:
        0.0
    """

    if product_value is None:
        return 0.0

    product_numeric = to_float(product_value)
    preference_numeric = to_float(preference_value)

    # Numeric preference
    if product_numeric is not None:
        return numeric_direction_signal(
            product_value=product_numeric,
            direction=direction,
            preference_value=preference_numeric,
        )

    # Categorical preference
    if direction == "prefer_value":
        return categorical_match(
            product_value,
            preference_value,
        )

    # A categorical attribute without a concrete value cannot
    # currently be evaluated directly.
    return 0.0


def extract_preference_features(
    product: dict[str, Any],
    preferences: ResolvedRankingPreferences,
) -> dict[str, float]:
    """
    Extract product/user interaction features.

    Only attributes that actually appear in the resolved user
    preferences generate preference-specific features.

    This makes the function category-agnostic.

    Example:

        User:
            "I want a cheap cotton shirt"

        Resolved preferences:
            price -> prefer_low
            material -> prefer_value("cotton")

        The function generates features related to:

            price
            material

        It does not need to know that "material" belongs to clothing.
    """

    features: dict[str, float] = {}

    for preference in preferences.attributes:
        attribute_name = normalize_attribute_name(
            preference.attribute
        )

        if not attribute_name:
            continue

        product_value = get_product_value(
            product,
            preference.attribute,
        )

        # -------------------------------------------------------------------
        # Presence
        # -------------------------------------------------------------------

        features[
            f"preference_{attribute_name}_present"
        ] = (
            1.0
            if product_value is not None
            else 0.0
        )

        # -------------------------------------------------------------------
        # Direction
        # -------------------------------------------------------------------

        features[
            f"preference_{attribute_name}_direction"
        ] = DIRECTION_VALUE[
            preference.direction
        ]

        # -------------------------------------------------------------------
        # Importance
        # -------------------------------------------------------------------

        features[
            f"preference_{attribute_name}_importance"
        ] = IMPORTANCE_VALUE[
            preference.importance
        ]

        # -------------------------------------------------------------------
        # Product numeric value
        # -------------------------------------------------------------------

        numeric_value = to_float(product_value)

        if numeric_value is not None:
            features[
                f"preference_{attribute_name}_value"
            ] = numeric_value

        # -------------------------------------------------------------------
        # Preference value
        # -------------------------------------------------------------------

        preference_numeric = to_float(
            preference.value
        )

        if preference_numeric is not None:
            features[
                f"preference_{attribute_name}_target"
            ] = preference_numeric

        # -------------------------------------------------------------------
        # Match signal
        # -------------------------------------------------------------------

        features[
            f"preference_{attribute_name}_match"
        ] = calculate_preference_match(
            product_value=product_value,
            direction=preference.direction,
            preference_value=preference.value,
        )

    return features


# ---------------------------------------------------------------------------
# Universal preferences
# ---------------------------------------------------------------------------


def extract_universal_preference_features(
    product: dict[str, Any],
    preferences: ResolvedRankingPreferences,
) -> dict[str, float]:
    """
    Extract features for universal preferences.

    Universal preferences currently include:

        price
        rating
        popularity

    These are separate from dynamic catalog attributes because
    they apply across product categories.
    """

    features: dict[str, float] = {}

    universal_preferences = {
        "price": preferences.price,
        "rating": preferences.rating,
        "popularity": preferences.popularity,
    }

    for attribute, preference in universal_preferences.items():

        # No preference for this universal attribute.
        if preference is None:
            features[
                f"universal_{attribute}_preferred"
            ] = 0.0

            features[
                f"universal_{attribute}_importance"
            ] = 0.0

            features[
                f"universal_{attribute}_direction"
            ] = 0.0

            continue

        # User explicitly cares about this attribute.
        features[
            f"universal_{attribute}_preferred"
        ] = 1.0

        features[
            f"universal_{attribute}_importance"
        ] = IMPORTANCE_VALUE[
            preference.importance
        ]

        features[
            f"universal_{attribute}_direction"
        ] = DIRECTION_VALUE[
            preference.direction
        ]

        product_value = get_product_value(
            product,
            attribute,
        )

        numeric_value = to_float(product_value)

        if numeric_value is None:
            features[
                f"universal_{attribute}_present"
            ] = 0.0

            features[
                f"universal_{attribute}_value"
            ] = 0.0

            features[
                f"universal_{attribute}_match"
            ] = 0.0

            continue

        features[
            f"universal_{attribute}_present"
        ] = 1.0

        features[
            f"universal_{attribute}_value"
        ] = numeric_value

        features[
            f"universal_{attribute}_match"
        ] = numeric_direction_signal(
            product_value=numeric_value,
            direction=preference.direction,
        )
    return features

# ---------------------------------------------------------------------------
# Main feature builder
# ---------------------------------------------------------------------------


def build_product_features(
    product: dict[str, Any],
    preferences: ResolvedRankingPreferences,
) -> dict[str, float]:
    """
    Build the complete raw ML feature vector for one
    product/user-preference pair.

    This is the main public entry point of the module.

    The function intentionally does NOT perform:

        - candidate-set normalization
        - label generation
        - model prediction
        - ranking
        - category-specific assumptions
    """

    features: dict[str, float] = {}

    # Product-level universal features.
    features.update(
        extract_product_features(product)
    )

    # Dynamic category-specific catalog attributes.
    features.update(
        extract_attribute_features(product)
    )

    # User preference / product interactions.
    features.update(
        extract_preference_features(
            product,
            preferences,
        )
    )

    # Universal user preferences.
    features.update(
        extract_universal_preference_features(
            product,
            preferences,
        )
    )

    return features

