from app.rag.vectorstore import get_vectorstore

vectorstore = get_vectorstore()


def documents_to_context(documents) -> str:
    return "\n\n".join(
        document.page_content
        for document in documents
    )

# retriever = vectorstore.as_retriever(
#     search_kwargs={
#         "k": 2,
#     }
# )
async def retrieve_documents(query: str, k: int = 4):
    results = await vectorstore.asimilarity_search_with_score(
        query,
        k=k,
    )

    print("\n=== RETRIEVAL RESULTS ===")

    for i, (document, score) in enumerate(results, start=1):
        print(f"\n--- DOCUMENT {i} ---")
        print("Score:", score)
        print("Metadata:", document.metadata)
        print("Content:")
        print(document.page_content)

    return [document for document, score in results]