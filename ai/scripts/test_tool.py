import asyncio

from app.services.llm import llm_with_tools


async def main():
    response = await llm_with_tools.ainvoke(
        "Find me laptops under $1000 with a rating above 4."
    )

    print("CONTENT:")
    print(response.content)

    print("\nTOOL CALLS:")
    print(response.tool_calls)


asyncio.run(main())