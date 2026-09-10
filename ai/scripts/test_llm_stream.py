# scripts/test_llm_stream.py

import asyncio

from app.services.llm import llm


async def main():
    print("=== STREAM TEST START ===")

    async for chunk in llm.astream(
        "Explain what a laptop is in three short sentences."
    ):
        if chunk.content:
            print("CHUNK:", repr(chunk.content))

    print("=== STREAM TEST FINISHED ===")


asyncio.run(main())