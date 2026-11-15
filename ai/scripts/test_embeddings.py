
import asyncio

from app.rag.embeddings import embeddings


async def main():
    print("=== EMBEDDINGS TEST START ===")

    text = "How can I track my online shop order?"

    print(f"\nInput text: {text}")

    try:
        vector = await embeddings.aembed_query(text)

        print("\n=== EMBEDDING RESPONSE ===")
        print(f"Dimensions: {len(vector)}")
        print(f"First 10 values: {vector[:10]}")
        print(f"Vector type: {type(vector)}")

        print("\n=== TEST SUCCESSFUL ===")

    except Exception as e:
        print("\n=== EMBEDDING ERROR ===")
        print(f"{type(e).__name__}: {e}")

    print("\n=== EMBEDDINGS TEST FINISHED ===")


if __name__ == "__main__":
    asyncio.run(main())

# uv run python -m scripts.test_embeddings