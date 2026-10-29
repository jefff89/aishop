# This file will prepare uploaded images before embedding generation. Keeping preprocessing separate means we can validate untrusted uploads
# and handle image orientation consistently without mixing those concerns into model loading.
from io import BytesIO
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError


MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_IMAGE_PIXELS = 20_000_000  # 20 megapixels

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


def preprocess_image(image_bytes: bytes) -> Image.Image:
    """
    Validate uploaded image bytes and return a normalized RGB PIL image.

    - Limits upload size and pixel count.
    - Accepts JPEG, PNG, and WebP.
    - Corrects EXIF orientation.
    - Converts the image to RGB for consistent model preprocessing.

    Raises ValueError when the input is invalid or unsupported.
    """
    if not image_bytes:
        raise ValueError("The uploaded image is empty.")

    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise ValueError("Image size must not exceed 10 MB.")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)

            with Image.open(BytesIO(image_bytes)) as image:
                if image.format not in ALLOWED_FORMATS:
                    raise ValueError(
                        "Unsupported image format. Upload a JPEG, PNG, or WebP image."
                    )

                width, height = image.size

                if width <= 0 or height <= 0:
                    raise ValueError("The image has invalid dimensions.")

                if width * height > MAX_IMAGE_PIXELS:
                    raise ValueError(
                        "Image dimensions must not exceed 20 megapixels."
                    )

                # Decode the image while it is inside the context manager.
                image.load()

                # Correct phone-camera orientation before converting to RGB.
                oriented_image = ImageOps.exif_transpose(image)

                # Return a standalone image that remains usable after closing
                # the source image.
                return oriented_image.convert("RGB").copy()

    except ValueError:
        raise
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
    ) as exc:
        raise ValueError("The uploaded file is not a valid supported image.") from exc

# Why these checks matter
# - 10 MB limit: prevents unnecessarily large uploads from consuming excessive memory.
# - 20-megapixel limit: helps protect against oversized decoded images.
# - Format validation: prevents unsupported formats from reaching the model.
# - EXIF orientation: makes phone photos display in their intended orientation.
# - RGB conversion: gives the next stage a consistent image format.