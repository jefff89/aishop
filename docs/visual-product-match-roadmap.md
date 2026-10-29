# Visual Product Match — Implementation Roadmap

This roadmap consolidates the implementation plans discussed in the two most recent assistant responses. It is based on the current project architecture described in those responses; details that still need verification are called out explicitly.

## 1. Goal

Add **Visual Product Match** to the ecommerce site: a user uploads an image or screenshot, the system finds visually similar catalog products, and the frontend displays the results.

The feature will be a separate product-search capability. Existing chat and text search should continue working without changes.

## 2. Proposed architecture

```text
Next.js frontend
    |
    | Upload image
    v
NestJS backend
POST /products/visual-search
    |
    v
Python FastAPI AI service
POST /vision/search
    |
    +-- Validate and preprocess image
    +-- Generate image embedding with OpenCLIP
    +-- Search dedicated Chroma image collection
    +-- Return matching product/image IDs
    |
    v
NestJS backend
    |
    +-- Fetch authoritative product records from PostgreSQL
    +-- Apply active, stock, price, and other catalog rules
    +-- Deduplicate products when multiple images match
    |
    v
Next.js frontend
    |
    +-- Similar-product cards
    +-- Loading, error, and empty states
```

**Ownership boundaries**
- **Next.js:** image upload, preview, interaction, and result display.
- **NestJS:** public API, request validation, catalog rules, and authoritative product data.
- **Python FastAPI:** image preprocessing, embedding generation, and visual vector retrieval.
- **Chroma:** a dedicated collection for image embeddings, separate from the existing text/RAG collection.
- **PostgreSQL:** source of truth for product availability, prices, and catalog metadata.

LangGraph does not need to be part of the initial visual-search request path; this is a direct retrieval task.

## 3. Existing project context

The project architecture described so far includes:
- Next.js frontend with an existing chat UI.
- NestJS backend with PostgreSQL/TypeORM and product search.
- Python FastAPI AI service with LangGraph.
- Existing text-oriented RAG modules and Chroma integration.
- A separate recommendation/ranking subsystem.

The backend product model was described as containing fields such as `id`, `name`, `slug`, `description`, `basePrice`, `totalStock`, `isActive`, `primaryImageUrl`, `rating`, `reviewCount`, and `attributes`. Product variants include variant-specific price and stock data, plus an `imageIds` reference.

**Verification needed:** the available backend source did not establish how `imageIds` resolve to actual image URLs, nor did it establish a complete image-asset entity/service. The first indexing pass can potentially use `primaryImageUrl`, but image storage and variant-image resolution must be checked before finalizing the indexing strategy.

## 4. Phased implementation plan

### Phase 1 — Inspect and confirm integration points

Before coding, confirm:
- The actual Python AI service structure and dependency configuration.
- How Chroma is initialized and how the existing text collection is configured.
- How product image URLs are stored, served, and updated.
- Whether variant images can be resolved from `imageIds`.
- How NestJS communicates with the Python service.
- The frontend routing and product-card components to reuse.

**Deliverable:** a concrete integration plan grounded in the repository, with no guessed module names or unnecessary architectural replacements.

### Phase 2 — Build the Python vision foundation

Create a focused module under `ai/app/vision/`, with responsibilities similar to:

```text
ai/app/vision/
    __init__.py
    model.py
    preprocessing.py
    embeddings.py
    search.py
    ingest.py
```

Responsibilities:
- `model.py`: load the vision model once at service startup or first use.
- `preprocessing.py`: validate and preprocess uploaded images consistently.
- `embeddings.py`: convert images into embeddings.
- `search.py`: retrieve nearest image vectors from Chroma.
- `ingest.py`: index catalog images.

Use an image-text embedding model such as OpenCLIP as the initial candidate. Confirm compatibility, deployment constraints, and dependencies before committing to a specific checkpoint. Keep the model and preprocessing identical for catalog images and user-uploaded query images.

**Deliverable:** tested image preprocessing and embedding generation, without changing existing chat or RAG behavior.

### Phase 3 — Index catalog images

Build an idempotent ingestion job:

```text
Catalog product
    |
    v
Resolve usable image URLs
    |
    v
Download and preprocess images
    |
    v
Generate image embeddings
    |
    v
Store embeddings and metadata in a dedicated Chroma image collection
```

Suggested metadata:
- `product_id`
- `image_url` or a stable image identifier
- Whether the image is primary, if known

Index the primary product image first. Add gallery or variant images only after confirming how they are represented and retrieved in the project.

Requirements:
- Re-running ingestion should not create duplicate records.
- Product images that change should be re-indexed.
- Deleted or inactive products should not continue appearing as valid results.
- Multiple matching images for one product should be deduplicated in final results.
- Use the same model and preprocessing for indexing and querying.

**Deliverable:** a populated image collection and a repeatable re-indexing process.

### Phase 4 — Add NestJS visual-search API

Add `POST /products/visual-search` following the project's existing controller, service, validation, and error-handling conventions.

The endpoint should:
1. Validate the uploaded file type and size.
2. Call the Python visual-search service.
3. Receive candidate product/image IDs and similarity scores.
4. Fetch authoritative product records from PostgreSQL.
5. Apply catalog rules such as active status, availability, and requested filters.
6. Deduplicate products and return a frontend-friendly response.

The backend should remain authoritative for price, stock, product status, and catalog metadata. Do not trust vector-store metadata as the final source of these fields.

**Deliverable:** a working API that returns real catalog products for an uploaded image.

### Phase 5 — Build the frontend experience

Add an image-search page or entry point using the existing frontend patterns. A proposed route is:

```text
/front/src/app/search/image/page.tsx
```

Confirm the actual app-router structure before choosing the final path.

Initial UX:
- Upload an image.
- Preview the selected image.
- Replace or remove the image.
- Show loading, error, and no-results states.
- Display similar products using existing product-card conventions.

Possible later enhancements:
- Drag and drop.
- Paste a screenshot.
- Camera capture.
- Crop or select a region before searching.
- Start visual search from a product page.

**Deliverable:** an end-to-end visual-search flow accessible to shoppers.

### Phase 6 — Evaluate and improve quality

Test with real catalog and query images, including:
- Product photos with different backgrounds.
- Cropped or resized images.
- Screenshots and images with surrounding clutter.
- Multiple objects in one image.
- Products with several indexed images.

Measure:
- Whether the correct product appears in the top results.
- Search latency.
- Failure rates for invalid or unsupported uploads.
- Indexing freshness when product images change.

Tune the model, preprocessing, candidate count, and optional category filtering based on measured results. Do not show a precise percentage such as “94% match” until the similarity score has been calibrated and its meaning is defensible.

## 5. Initial ranking strategy

For the first version, rank by image-vector similarity and deduplicate by product.

A later version could combine visual similarity with category match or product popularity/rating. Any weighted formula—for example, 70% visual similarity, 20% category match, and 10% popularity—should be treated as a hypothesis to evaluate, not as a validated scoring system.

## 6. Security, reliability, and performance

- Validate file type and size on the server.
- Avoid retaining uploaded query images unless there is a clear product need and an appropriate retention policy.
- Handle unreachable or invalid catalog image URLs during indexing.
- Keep model loading out of the per-request hot path.
- Add timeouts and clear error handling between NestJS and FastAPI.
- Reuse existing request throttling and validation where appropriate.
- Track indexing failures and make ingestion safe to retry.
- Benchmark latency in the actual deployment environment before setting an SLA.

A sub-500 ms end-to-end target may be worth testing, but it is not guaranteed; actual performance depends on model, hardware, image size, vector-store configuration, network calls, and catalog size.

## 7. Future enhancement: multi-object visual search

A later version could support screenshots containing several product types:

1. Detect or let the user select an object in the image.
2. Identify the selected category, such as shoes or a shirt.
3. Search the catalog using the selected crop and category.
4. Return visually similar items for that object.

Object detection (for example, with a suitable detection model) is an optional future feature. It should not be added to the MVP until single-image visual search is working and evaluated.

## 8. Key engineering decisions

- Keep visual search separate from existing text RAG and chat.
- Use a dedicated image-embedding collection; do not mix vectors from incompatible embedding spaces.
- Keep PostgreSQL/NestJS as the source of truth for catalog data.
- Start with a small, testable vision module and an idempotent indexer.
- Avoid unnecessary new infrastructure until the existing Chroma deployment and image storage have been verified.
- Reuse existing frontend and backend conventions wherever possible.

## 9. Immediate next steps

1. Inspect the Python AI service's Chroma configuration and dependency file.
2. Confirm image URL and variant-image resolution in the backend.
3. Choose the image embedding model and deployment approach.
4. Implement and test preprocessing plus embedding generation.
5. Create the dedicated image collection and catalog indexer.
6. Add the NestJS endpoint.
7. Build the frontend upload and results UI.
8. Evaluate with real examples and iterate.

The first coding milestone should be **a tested Python vision module that produces consistent image embeddings**. Once that foundation is reliable, indexing and API integration can be built around it.
