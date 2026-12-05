# scripts/test_vectorstore.py

from app.rag.vectorstore import get_vectorstore


vectorstore = get_vectorstore()

print("Collection:", vectorstore._collection.name)
print("Documents:", vectorstore._collection.count())

results = vectorstore.similarity_search(
    "Does the Dell Inspiron 15 support 16 GB of RAM?",
    k=3,
)

for index, document in enumerate(results, start=1):
    print(f"\nResult {index}")
    print("Product:", document.metadata.get("product_name"))
    print("Content:", document.page_content)