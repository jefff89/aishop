from langchain_core.messages import SystemMessage
from langgraph.graph import END, START, MessagesState, StateGraph

from app.services.llm import llm


SYSTEM_PROMPT = """
You are an AI shopping assistant for an online store.

Your job is to help customers:
- find products
- compare products
- understand product features
- answer general shopping questions

Be helpful and concise.

Important:
You do not have access to the store's product database yet.
Do not invent product names, prices, inventory,
or other store-specific information.
"""


async def generate_answer(state: MessagesState):
    messages = [
        SystemMessage(content=SYSTEM_PROMPT),
        *state["messages"],
    ]

    response = await llm.ainvoke(messages)

    return {
        "messages": [response],
    }


builder = StateGraph(MessagesState)

builder.add_node(
    "generate_answer",
    generate_answer,
)

builder.add_edge(
    START,
    "generate_answer",
)

builder.add_edge(
    "generate_answer",
    END,
)

shop_graph = builder.compile()