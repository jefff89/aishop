from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.rag.documents import DOCUMENTS
from app.rag.vectorstore import get_vectorstore


def ingest_documents():
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=50,
    )

    chunks = splitter.split_documents(DOCUMENTS)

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

    print(f"Ingested {len(chunks)} chunks.")