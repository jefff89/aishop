# scripts/test_shop_graph.py

import asyncio

from langchain_core.messages import HumanMessage

from app.services.graph import shop_graph


async def main():
    result = await shop_graph.ainvoke({
        "messages": [
            HumanMessage(
                content="Find me laptops under $1000 with a rating above 4."
            )
        ]
    })

    for message in result["messages"]:
        print("\n---")
        print("TYPE:", type(message).__name__)
        print("CONTENT:", message.content)

    print("\nINTENT:")
    print(result.get("intent"))

    print("\nPRODUCTS:")
    print(result.get("products"))


asyncio.run(main())