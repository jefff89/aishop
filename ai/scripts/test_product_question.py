import asyncio

from langchain_core.messages import HumanMessage

from app.services.graph import shop_graph


async def main():
    result = await shop_graph.ainvoke(
        {
            "messages": [
                HumanMessage(
                    content="Is the Dell Inspiron 15 suitable for university students?"
                )
            ]
        }
    )

    print("\n=== INTENT ===")
    print(result.get("intent"))

    print("\n=== PRODUCTS ===")
    print(result.get("products"))

    print("\n=== CONTEXT ===")
    print(result.get("context"))

    print("\n=== MESSAGES ===")
    for message in result["messages"]:
        print(f"\n{type(message).__name__}:")
        print(message.content)


if __name__ == "__main__":
    asyncio.run(main())