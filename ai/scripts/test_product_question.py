import asyncio

from langchain_core.messages import HumanMessage

from app.services.graph import shop_graph


async def main():
    result = await shop_graph.ainvoke(
        {
            "messages": [
                HumanMessage(
                    content="Does the Dell Inspiron 15 have 16 GB RAM?"
                )
            ]
        }
    )

    print("\n--- FINAL ANSWER ---")

    for message in result["messages"]:
        print(type(message).__name__)
        print(message.content)


if __name__ == "__main__":
    asyncio.run(main())