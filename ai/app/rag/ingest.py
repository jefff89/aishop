
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.services.product_knowledge_api import (
    fetch_product_knowledge,
)
from app.rag.documents import products_to_documents
from app.rag.vectorstore import (
    get_existing_documents,
    delete_sources,
    delete_collection,
    add_documents,
)


async def ingest_documents(rebuild: bool = False):

    # Delete the old collection if rebuilding
    if rebuild:
        print("=== REBUILDING VECTOR DATABASE ===")
        delete_collection()

    products = await fetch_product_knowledge()

    documents = products_to_documents(products)

    existing_documents = get_existing_documents()

    existing_by_source = {
        metadata["source_id"]: metadata
        for metadata in existing_documents
        if metadata.get("source_id")
    }

    current_by_source = {
        document.metadata["source_id"]: document
        for document in documents
    }

    added = []
    changed = []
    unchanged = []

    for source_id, document in current_by_source.items():
        existing_document = existing_by_source.get(source_id)

        if existing_document is None:
            added.append(document)
            continue

        if (
            existing_document.get("content_hash")
            != document.metadata.get("content_hash")
        ):
            changed.append(document)
            continue

        unchanged.append(document)

    deleted = [
        source_id
        for source_id in existing_by_source
        if source_id not in current_by_source
    ]

    print(f"Fetched: {len(products)} products")
    print(f"Added: {len(added)}")
    print(f"Changed: {len(changed)}")
    print(f"Unchanged: {len(unchanged)}")
    print(f"Deleted: {len(deleted)}")

    sources_to_delete = [
        document.metadata["source_id"]
        for document in changed
    ]

    sources_to_delete.extend(deleted)

    delete_sources(sources_to_delete)

    documents_to_index = added + changed

    if not documents_to_index:
        print("Nothing to index.")
        return

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=50,
    )

    chunks = splitter.split_documents(documents_to_index)

    ids = []

    for index, chunk in enumerate(chunks):
        source_id = chunk.metadata["source_id"]
        chunk_id = f"{source_id}-chunk-{index}"
        ids.append(chunk_id)

    add_documents(
        documents=chunks,
        ids=ids,
    )

    print(f"Indexed chunks: {len(chunks)}")
    print("=== INGESTION FINISHED ===")
