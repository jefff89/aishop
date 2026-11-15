import asyncio

from app.rag.ingest import ingest_documents


if __name__ == "__main__":
    asyncio.run(ingest_documents(rebuild=True))

# uv run python -m scripts.ingest_rag

# The process will:
# 1. Delete the old shop_knowledge collection.
# 2. Fetch all products from your product knowledge API.
# 3. Convert products into LangChain documents.
# 4. Split documents into chunks.
# 5. Generate new embeddings using NVIDIA Nemotron 3.5 Embed 8B through OpenRouter.
# 6. Store the new vectors in ChromaDB.


# rebuild=True	Re-embed everything after changing embedding models
# rebuild=False	Incrementally update products when their content changes