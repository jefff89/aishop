from langchain_chroma import Chroma

from app.rag.embeddings import embeddings


COLLECTION_NAME = "shop_knowledge"
PERSIST_DIRECTORY = "./data/chroma"


def get_vectorstore() -> Chroma:
    return Chroma(
        collection_name=COLLECTION_NAME,
        embedding_function=embeddings,
        persist_directory=PERSIST_DIRECTORY,
    )

def delete_collection() -> None:
    """Delete the entire Chroma collection."""
    vectorstore = get_vectorstore()

    vectorstore.delete_collection()

    print(f"Deleted collection: {COLLECTION_NAME}")

def get_existing_documents() -> list[dict]:
    vectorstore = get_vectorstore()

    result = vectorstore._collection.get(
        include=["metadatas"],
    )

    documents = []

    for metadata in result.get("metadatas", []):
        if metadata:
            documents.append(metadata)

    return documents


def delete_sources(source_ids: list[str]) -> None:
    if not source_ids:
        return

    vectorstore = get_vectorstore()

    vectorstore._collection.delete(
        where={
            "source_id": {
                "$in": source_ids,
            }
        }
    )


def add_documents(
    documents,
    ids: list[str],
) -> None:
    vectorstore = get_vectorstore()

    vectorstore.add_documents(
        documents=documents,
        ids=ids,
    )