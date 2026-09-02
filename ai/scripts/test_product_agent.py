import asyncio

from langchain_core.messages import HumanMessage

from app.services.graph import product_search_graph


async def main():
    result = await product_search_graph.ainvoke({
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

        if hasattr(message, "tool_calls") and message.tool_calls:
            print("TOOL CALLS:", message.tool_calls)


asyncio.run(main())