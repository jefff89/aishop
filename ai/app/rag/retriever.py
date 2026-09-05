from app.rag.vectorstore import get_vectorstore


vectorstore = get_vectorstore()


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


async def retrieve_documents(
    query: str,
    k: int = 4,
    score_threshold: float = 0.6,
    metadata_filter: dict | None = None,
):
    search_kwargs = {
        "k": k,
    }

    if metadata_filter:
        search_kwargs["filter"] = metadata_filter

    results = await vectorstore.asimilarity_search_with_score(
        query,
        **search_kwargs,
    )

    filtered = [
        document
        for document, score in results
        if score <= score_threshold
    ]

    unique = deduplicate_documents(filtered)

    print("\n=== RETRIEVAL ===")
    print("Query:", query)
    print("Metadata filter:", metadata_filter)
    print("Retrieved:", len(results))
    print("After threshold:", len(filtered))
    print("After deduplication:", len(unique))

    for document in unique:
        print("\n---")
        print(document.metadata)
        print(document.page_content)

    return unique


def documents_to_context(documents) -> str:
    return "\n\n---\n\n".join(
        document.page_content
        for document in documents
    )