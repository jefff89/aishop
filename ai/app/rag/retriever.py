from app.rag.vectorstore import get_vectorstore

vectorstore = get_vectorstore()

def documents_to_context(documents) -> str:
    return "\n\n".join(
        document.page_content
        for document in documents
    )

async def retrieve_documents(
    query: str,
    k: int = 4,
    score_threshold: float = 0.6,
):
    results = await vectorstore.asimilarity_search_with_score(
        query,
        k=k,
    )

    filtered = []

    print("\n=== RETRIEVAL RESULTS ===")

    for document, score in results:
        print("\n---")
        print("Score:", score)
        print("Metadata:", document.metadata)

        if score <= score_threshold:
            filtered.append(document)

    print(
        f"\nRetrieved: {len(results)}, "
        f"kept: {len(filtered)}, "
        f"threshold: {score_threshold}"
    )

    return filtered