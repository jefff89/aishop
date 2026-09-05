from typing import Literal
from pathlib import Path
from langgraph.graph import END, START, MessagesState, StateGraph

from app.services.intent import intent_classifier
from app.services.llm import llm
from app.services.tools import (
    ProductSearchParams,
    search_store_products,
)

from app.services.product_question import extract_product_question
from app.services.product_api import find_product

from app.rag.retriever import retrieve_documents, documents_to_context

class ShopState(MessagesState):
    intent: Literal[
    "product_search",
    "product_question",
    # "store_policy",
    # "recommendation",
    "general_chat",
    ]
    context: str
    products: list[dict]

product_search_llm = llm.with_structured_output(
    ProductSearchParams
)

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
    last_message = state["messages"][-1]

    params = await product_search_llm.ainvoke(
        f"""
        Extract product search criteria from this user's request.

        User request:
        {last_message.content}
        """
    )
    print("\n=== PRODUCT SEARCH PARAMS ===")
    print(params)
    print(params.model_dump())
    
    products = await search_store_products.ainvoke(
        params.model_dump()
    )
    print("\n=== PRODUCT SEARCH RESULTS ===")
    print(products)

    return {
        "products": products,
    }


async def product_question(state: ShopState):
    last_message = state["messages"][-1]

    extracted = await extract_product_question(
        last_message.content
    )

    products = []

    if extracted.product_query:
        products = await find_product(
            extracted.product_query
        )

    documents = await retrieve_documents(
        query=extracted.question,
        k=4,
        score_threshold=0.6,
        metadata_filter={
            "type": extracted.knowledge_type
        },
    )

    context = documents_to_context(documents)

    return {
        "products": products,
        "context": context,
    }


async def general_chat(state: ShopState):
    return {
        "context": ""
    }

async def generate_answer(state: ShopState):
    last_message = state["messages"][-1]
    # print('state in generate_answer', state)

    prompt = f"""
You are an AI shopping assistant.

Answer the user's question using ONLY the information provided
in PRODUCTS and STORE CONTEXT.

PRODUCTS:
{state.get("products", [])}

STORE CONTEXT:
{state.get("context", "")}

USER QUESTION:
{last_message.content}

Rules:
- Never invent product names.
- Never invent prices.
- Never invent product specifications.
- Never claim a product exists unless it appears in PRODUCTS or STORE CONTEXT.
- For product search results, only recommend products present in PRODUCTS.
- Treat PRODUCTS as authoritative catalog data.
- If the available information is insufficient, say so.
- Do not mention internal APIs, databases, retrieval, LangGraph, or implementation details.
- Be concise and helpful.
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
# from pathlib import Path

# png = shop_graph.get_graph().draw_mermaid_png()

# Path("graph.png").write_bytes(png)
# for running the graph.py and generatrin the image
# uv run python -m app.services.graph