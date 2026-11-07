# This file will:
# 1. Receive product IDs and image URLs.
# 2. Download catalog images.
# 3. Generate OpenCLIP embeddings.
# 4. Store them in product_images.
# 5. Use stable IDs so rerunning ingestion updates existing records instead of creating duplicates.


import hashlib

import httpx

from app.vision.embeddings import image_embedding
from app.vision.vectorstore import get_image_collection

from urllib.parse import urlparse
import ipaddress
import socket


IMAGE_TIMEOUT = 15.0
MAX_IMAGE_BYTES = 10 * 1024 * 1024




#   What below function protects against
# - HTTP URLs that don't use encryption.
# - Localhost and internal network addresses.
# - Private and non-public IP addresses.
# - URLs containing embedded credentials.
# - Hostnames that cannot be resolved.

def validate_image_url(image_url: str) -> None:
    """
    Validate that an image URL uses HTTPS and resolves
    exclusively to publicly routable IP addresses.

    """
    try:
        parsed = urlparse(image_url)

        if parsed.scheme != "https":
            raise ValueError("Only HTTPS image URLs are allowed.")

        if not parsed.hostname:
            raise ValueError("Invalid image URL.")

        if parsed.username or parsed.password:
            raise ValueError("Image URLs must not contain credentials.")

        hostname = parsed.hostname

        # Reject localhost and local/internal hostnames.
        if hostname.lower() == "localhost" or hostname.endswith(".local"):
            raise ValueError("Local image URLs are not allowed.")

        addresses = socket.getaddrinfo(
            hostname,
            parsed.port or 443,
            type=socket.SOCK_STREAM,
        )
        # for address in addresses:
        #     ip = ipaddress.ip_address(address[4][0])
        #     print(f"Image host: {hostname}, resolved IP: {ip}, public: {ip.is_global}")
        
        if not addresses:
            raise ValueError("Image URL hostname could not be resolved.")

        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])

            if not ip.is_global:
                raise ValueError(
                    "Image URLs must resolve to public IP addresses."
                )

    except ValueError:
        raise
    except (socket.gaierror, OSError):
        raise ValueError("Could not validate image URL.")


#   What below function does
# - Downloads cannot exceed 10 MB, even when the server sends a larger response.
# - Redirects are checked before following them.
# - Every redirect destination must pass your HTTPS and public-IP validation.
# - Downloads have a timeout.

def download_product_image(image_url: str) -> bytes:
    """
    Download an image with HTTPS validation, safe redirects,
    and a strict response-size limit.
    """
    current_url = image_url

    with httpx.Client(
        timeout=IMAGE_TIMEOUT,
        follow_redirects=False,
    ) as client:

        for _ in range(6):
            validate_image_url(current_url)

            with client.stream("GET", current_url) as response:

                if response.is_redirect:
                    location = response.headers.get("location")

                    if not location:
                        raise ValueError("Invalid image redirect.")

                    current_url = str(
                        httpx.URL(current_url).join(location)
                    )
                    continue

                response.raise_for_status()

                content_type = response.headers.get(
                    "content-type", ""
                )

                if not content_type.lower().startswith("image/"):
                    raise ValueError(
                        "The URL did not return an image."
                    )

                content_length = response.headers.get(
                    "content-length"
                )

                if content_length:
                    try:
                        if int(content_length) > MAX_IMAGE_BYTES:
                            raise ValueError(
                                "Product image exceeds the 10 MB limit."
                            )
                    except ValueError as error:
                        if "exceeds" in str(error):
                            raise
                        raise ValueError(
                            "Invalid image content length."
                        )

                image_bytes = bytearray()

                for chunk in response.iter_bytes():
                    image_bytes.extend(chunk)

                    if len(image_bytes) > MAX_IMAGE_BYTES:
                        raise ValueError(
                            "Product image exceeds the 10 MB limit."
                        )

                return bytes(image_bytes)

    raise ValueError("Too many image redirects.")


def create_image_id(product_id: str, image_url: str) -> str:
    """
    Generate a stable ID for a product image.

    The same product and URL always produce the same ID.
    """
    value = f"{product_id}:{image_url}"

    return hashlib.sha256(value.encode("utf-8")).hexdigest()



def index_product_image(
    product_id: str,
    image_url: str,
    is_primary: bool = False,
) -> None:
    """
    Download a product image, generate its embedding,
    and store the current image in product_images.

    Re-indexing the same product replaces its previous image
    records, even when the image URL changes.
    """
    if not product_id or not image_url:
        raise ValueError("Product ID and image URL are required.")

    validate_image_url(image_url)

    image_bytes = download_product_image(image_url)

    embedding = image_embedding(image_bytes)
    collection = get_image_collection()
    image_id = create_image_id(product_id, image_url)

    # Remove stale records for this product, including records
    # associated with its previous image URL.
    collection.delete(
        where={"product_id": str(product_id)}
    )

    collection.upsert(
        ids=[image_id],
        embeddings=[embedding],
        metadatas=[
            {
                "product_id": str(product_id),
                "image_url": image_url,
                "is_primary": is_primary,
            }
        ],
    )


# Why upsert instead of add?
# This is important for catalog indexing.

# Suppose we run the indexing job three times for the same product image.
# - add() could fail because the ID already exists.
# - upsert() updates the existing record instead.
# That makes the indexing process safe to repeat.