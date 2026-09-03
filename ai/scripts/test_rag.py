import asyncio

from app.rag.retriever import retriever


async def main():
    question = "Does the Dell Inspiron support 16 GB RAM?"

    documents = await retriever.ainvoke(question)

    print("\n=== RETRIEVED DOCUMENTS ===")

    for i, document in enumerate(documents, start=1):
        print(f"\n--- DOCUMENT {i} ---")
        print("Metadata:")
        print(document.metadata)
        print("\nContent:")
        print(document.page_content)


if __name__ == "__main__":
    asyncio.run(main())