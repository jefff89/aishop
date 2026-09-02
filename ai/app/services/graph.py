from typing import Literal
from pathlib import Path
from langgraph.graph import END, START, MessagesState, StateGraph

from app.services.intent import intent_classifier
from app.services.llm import llm


class ShopState(MessagesState):
    intent: Literal[
    "product_search",
    "product_question",
    # "store_policy",
    # "recommendation",
    "general_chat",
    ]
    context: str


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
        "context": """
        No product database is connected yet.
        Product search will be connected to the NestJS API later.
        """
    }


async def product_question(state: ShopState):
    return {
        "context": """
        The store knowledge base is not connected yet.
        RAG will be implemented in a later step.
        """
    }


async def general_chat(state: ShopState):
    return {
        "context": ""
    }

async def generate_answer(state: ShopState):
    last_message = state["messages"][-1]

    prompt = f"""
        You are an AI shopping assistant.

        Use the following context to answer the user's question.

        Context:
        {state["context"]}

        User question:
        {last_message.content}

        If the context does not contain enough information,
        do not invent store-specific information.
        """

    response = await llm.ainvoke(prompt)

    return {
        "messages": [response],
    }

builder = StateGraph(ShopState)

builder.add_node("classify_intent", classify_intent)
builder.add_node("product_search", product_search)
builder.add_node("product_question", product_question)
builder.add_node("general_chat", general_chat)
builder.add_node("generate_answer", generate_answer)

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
        # "store_policy": "store_policy",
        # "recommendation": "recommendation",
        "general_chat": "general_chat",
    },
)

builder.add_edge(
    "product_search",
    "generate_answer",
)

builder.add_edge(
    "product_question",
    "generate_answer",
)

builder.add_edge(
    "general_chat",
    "generate_answer",
)

builder.add_edge(
    "generate_answer",
    END,
)

shop_graph = builder.compile()
from pathlib import Path

png = shop_graph.get_graph().draw_mermaid_png()

Path("graph.png").write_bytes(png)
# for running the graph.py and generatrin the image
# uv run python -m app.services.graph