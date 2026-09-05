import asyncio

from app.rag.ingest import ingest_documents


if __name__ == "__main__":
    asyncio.run(ingest_documents())