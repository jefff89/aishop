# test_llm.py

import asyncio

from app.services.llm import llm


async def main():
    print("=== TEST START ===")

    response = await llm.ainvoke(
        "Say hello in one short sentence."
    )

    print("=== RESPONSE ===")
    print(response)

    print("=== TEST FINISHED ===")


asyncio.run(main())