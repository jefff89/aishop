from app.rag.vectorstore import get_vectorstore


# The Chroma handle is built lazily, on first use, instead of at import time.
#
# `get_vectorstore()` opens — and, when the store is written to, rewrites —
# `ai/data/chroma`. That used to happen the moment this module was imported,
# which put a write inside the tree `uvicorn --reload` watches. Under the dev
# command each reload therefore triggered the next one: a reload storm that
# eventually left the reloader holding the :8000 socket with a dead, defunct
# worker behind it, so every request (even /health) just hung. Keeping the
# side effect off the import path also means an unused worker never opens the
# store at all.
_vectorstore = None


def get_retriever():
    global _vectorstore

    if _vectorstore is None:
        _vectorstore = get_vectorstore()

    return _vectorstore


def deduplicate_documents(documents):
    unique = []
    seen_ids = set()

    for document in documents:
        document_id = (
            document.metadata.get("source_id")
            or document.metadata.get("product_id")
            or document.metadata.get("product_name")
            or document.page_content
        )

        if document_id in seen_ids:
            continue

        seen_ids.add(document_id)
        unique.append(document)

    return unique


# async def retrieve_documents(
#     query: str,
#     k: int = 4,
#     score_threshold: float = 0.6,
#     metadata_filter: dict | None = None,
# ):
#     search_kwargs = {
#         "k": k,
#     }

#     if metadata_filter:
#         search_kwargs["filter"] = metadata_filter

#     results = await get_retriever().asimilarity_search_with_score(
#         query,
#         **search_kwargs,
#     )

#     filtered = [
#         document
#         for document, score in results
#         if score <= score_threshold
#     ]

#     unique = deduplicate_documents(filtered)

#     print("\n=== RETRIEVAL ===")
#     print("Query:", query)
#     print("Metadata filter:", metadata_filter)
#     print("Retrieved:", len(results))
#     print("After threshold:", len(filtered))
#     print("After deduplication:", len(unique))

#     for document in unique:
#         print("\n---")
#         print(document.metadata)
#         print(document.page_content)

#     return unique


async def retrieve_documents(
    query: str,
    k: int = 4,
    score_threshold: float | None = None,
    metadata_filter: dict | None = None,
):
    search_kwargs = {
        "k": k,
    }

    if metadata_filter:
        search_kwargs["filter"] = metadata_filter

    results = await get_retriever().asimilarity_search_with_score(
        query,
        **search_kwargs,
    )

    print("\n=== RETRIEVAL SCORE DIAGNOSTICS ===")
    print("Query:", query)
    print("Metadata filter:", metadata_filter)
    print("Retrieved:", len(results))

    for index, (document, score) in enumerate(results, start=1):
        print(f"\nResult {index}")
        print("Distance:", score)
        print("Product:", document.metadata.get("product_name"))
        print("Content:", document.page_content[:200])

    if score_threshold is None:
        filtered = [document for document, score in results]
    else:
        filtered = [
            document
            for document, score in results
            if score <= score_threshold
        ]

    unique = deduplicate_documents(filtered)

    print("\nAfter threshold:", len(filtered))
    print("After deduplication:", len(unique))

    return unique



def documents_to_context(documents) -> str:
    return "\n\n---\n\n".join(
        document.page_content
        for document in documents
    )