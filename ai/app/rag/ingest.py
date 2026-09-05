from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.services.product_knowledge_api import (
    fetch_product_knowledge,
)
from app.rag.documents import products_to_documents
from app.rag.vectorstore import get_vectorstore


async def ingest_documents():
    products = await fetch_product_knowledge()

    documents = products_to_documents(products)

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=50,
    )

    chunks = splitter.split_documents(documents)

    ids = []

    for index, chunk in enumerate(chunks):
        source_id = chunk.metadata["source_id"]
        chunk_id = f"{source_id}-chunk-{index}"

        ids.append(chunk_id)

    vectorstore = get_vectorstore()

    vectorstore.delete(ids=ids)

    vectorstore.add_documents(
        documents=chunks,
        ids=ids,
    )

    print(f"Fetched {len(products)} products.")
    print(f"Created {len(documents)} documents.")
    print(f"Ingested {len(chunks)} chunks.")