from langchain_chroma import Chroma

from app.rag.embeddings import embeddings




COLLECTION_NAME = "shop_knowledge"
PERSIST_DIRECTORY = "./data/chroma"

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

def get_vectorstore() -> Chroma:
    return Chroma(
        collection_name=COLLECTION_NAME,
        embedding_function=embeddings,
        persist_directory=PERSIST_DIRECTORY,
    )