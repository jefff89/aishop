# This endpoint will accept an uploaded image using multipart/form-data
# and return matching product IDs and image metadata.

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from app.vision.preprocessing import MAX_IMAGE_BYTES
from app.vision.search import search_product_images
from app.vision.ingest import index_product_image
from app.vision.vectorstore import get_image_collection

class IndexProductImageRequest(BaseModel):
    product_id: str
    image_url: str
    is_primary: bool = True


router = APIRouter(prefix="/vision", tags=["Visual Search"])


@router.post("/search")
async def visual_search(
    file: UploadFile = File(...),
    limit: int = Query(default=10, ge=1, le=50),
):
    """
    Search for visually similar product images.
    """
    try:
        image_bytes = await file.read(MAX_IMAGE_BYTES + 1)

        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Image size must not exceed 10 MB.",
            )

        matches = search_product_images(
            image_bytes=image_bytes,
            limit=limit,
        )

        return {
            "count": len(matches),
            "matches": matches,
        }

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    finally:
        await file.close()

@router.post("/index")
async def index_product(request: IndexProductImageRequest):
    """
    Index or update a product's primary image.
    """
    if not request.product_id.strip():
        raise HTTPException(
            status_code=400,
            detail="Product ID is required.",
        )

    if not request.image_url.strip():
        raise HTTPException(
            status_code=400,
            detail="Image URL is required.",
        )

    try:
        await run_in_threadpool(
            index_product_image,
            request.product_id,
            request.image_url,
            request.is_primary,
        )

        return {
            "success": True,
            "product_id": request.product_id,
            "message": "Product image indexed successfully.",
        }

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to index product image.",
        ) from exc

@router.delete("/index/{product_id}")
async def delete_product_index(product_id: str):
    """
    Remove all indexed images belonging to a product.
    """
    if not product_id.strip():
        raise HTTPException(
            status_code=400,
            detail="Product ID is required.",
        )

    try:
        def remove_product_images():
            collection = get_image_collection()

            existing = collection.get(
                where={"product_id": product_id},
                include=[],
            )

            deleted_count = len(existing.get("ids", []))

            collection.delete(
                where={"product_id": product_id},
            )

            return deleted_count

        deleted_count = await run_in_threadpool(remove_product_images)

        return {
            "success": True,
            "product_id": product_id,
            "deleted_count": deleted_count,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to delete product image index.",
        ) from exc