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