import asyncio

from app.rag.retriever import retrieve_documents


async def test_query(query: str):
    print("\n" + "=" * 70)
    print("QUERY:")
    print(query)
    print("=" * 70)

    documents = await retrieve_documents(
        query=query,
        k=4,
        score_threshold=0.6,
    )

    print("\n=== FINAL DOCUMENTS ===")

    if not documents:
        print("No relevant documents found.")
        return

    for index, document in enumerate(documents, start=1):
        print(f"\n--- DOCUMENT {index} ---")
        print("Metadata:")
        print(document.metadata)

        print("\nContent:")
        print(document.page_content)


async def main():
    await test_query(
        "Does the Dell Inspiron 15 support 16 GB of RAM?"
    )

    await test_query(
        "Is the Dell Inspiron 15 good for university students?"
    )

    await test_query(
        "What is the return policy?"
    )

    await test_query(
        "Does the Dell Inspiron 15 have a touchscreen?"
    )


if __name__ == "__main__":
    asyncio.run(main())