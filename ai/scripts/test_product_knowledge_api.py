import asyncio

from app.services.product_knowledge_api import (
    fetch_product_knowledge,
)
from app.rag.documents import products_to_documents


async def main():
    products = await fetch_product_knowledge()

    print(f"Products fetched: {len(products)}")

    documents = products_to_documents(products)

    print(f"Documents created: {len(documents)}")

    for document in documents[:3]:
        print("\n=== DOCUMENT ===")
        print("Metadata:")
        print(document.metadata)

        print("\nContent:")
        print(document.page_content)


if __name__ == "__main__":
    asyncio.run(main())