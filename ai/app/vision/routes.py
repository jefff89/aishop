# This endpoint will accept an uploaded image using multipart/form-data
# and return matching product IDs and image metadata.

from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from app.vision.preprocessing import MAX_IMAGE_BYTES
from app.vision.search import search_product_images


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