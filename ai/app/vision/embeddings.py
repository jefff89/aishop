# normalized embedding vector that we'll later store in Chroma and use for similarity search.
import numpy as np

from app.vision.model import encode_image
from app.vision.preprocessing import preprocess_image


def image_embedding(image_bytes: bytes) -> list[float]:
    """
    Convert uploaded image bytes into a normalized image embedding.

    Args:
        image_bytes: Raw bytes of a JPEG, PNG, or WebP image.

    Returns:
        A normalized embedding as a list of Python floats.

    Raises:
        ValueError: If the uploaded image is invalid or unsupported.
    """
    image = preprocess_image(image_bytes)
    features = encode_image(image)

    # Normalize the vector so cosine similarity can be used consistently.
    norm = features.norm(p=2)

    if norm.item() == 0:
        raise ValueError("Could not generate a valid image embedding.")

    normalized = features / norm

    # Return plain Python floats for JSON serialization and vector storage.
    embedding = normalized.tolist()

    if not np.isfinite(embedding).all():
        raise ValueError("The generated image embedding contains invalid values.")

    return embedding

# Normalization gives every nonzero embedding a length of approximately 1.
# This is useful for comparing vectors using cosine similarity. It does not mean the resulting similarity score is a calibrated probability that two products match.