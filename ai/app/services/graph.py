from typing import Literal

from langgraph.graph import END, START, MessagesState, StateGraph

from app.services.intent import intent_classifier
from app.services.llm import llm


class ShopState(MessagesState):
    intent: Literal[
        "product_search",
        "product_question",
        "general_chat",
    ]


async def classify_intent(state: ShopState):
    last_message = state["messages"][-1]

    result = await intent_classifier.ainvoke({
        "message": last_message.content,
    })

    return {
        "intent": result.intent,
    }


def route_intent(state: ShopState):
    return state["intent"]


async def product_search(state: ShopState):
    return {
        "messages": [
            {
                "role": "assistant",
                "content": "Product search will be implemented next.",
            }
        ]
    }


async def product_question(state: ShopState):
    return {
        "messages": [
            {
                "role": "assistant",
                "content": "Product questions/RAG will be implemented later.",
            }
        ]
    }


async def general_chat(state: ShopState):
    response = await llm.ainvoke(state["messages"])

    return {
        "messages": [response],
    }


builder = StateGraph(ShopState)

builder.add_node(
    "classify_intent",
    classify_intent,
)

builder.add_node(
    "product_search",
    product_search,
)

builder.add_node(
    "product_question",
    product_question,
)

builder.add_node(
    "general_chat",
    general_chat,
)

builder.add_edge(
    START,
    "classify_intent",
)

builder.add_conditional_edges(
    "classify_intent",
    route_intent,
    {
        "product_search": "product_search",
        "product_question": "product_question",
        "general_chat": "general_chat",
    },
)

builder.add_edge("product_search", END)
builder.add_edge("product_question", END)
builder.add_edge("general_chat", END)

shop_graph = builder.compile()