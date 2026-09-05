from typing import Literal
from pathlib import Path
from langgraph.graph import END, START, MessagesState, StateGraph
from langchain_core.messages import AIMessage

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

    prompt = f"""
You are an AI shopping assistant.

Answer the user's question using ONLY the supplied store context.

STORE CONTEXT:
{state["context"]}

PRODUCTS:
{state.get("products", [])}

USER QUESTION:
{last_message.content}

Rules:
- Never invent product names.
- Never invent prices.
- Never invent specifications.
- Never claim a product exists unless it appears in the supplied information.
- If the information is insufficient, say so.
- Do not mention internal APIs, databases, retrieval, or LangGraph.
- Be concise and helpful.
"""

    chunks = []

    async for chunk in llm.astream(prompt):
        chunks.append(chunk.content)

    answer = "".join(chunks)

    return {
        "messages": [
            AIMessage(content=answer)
        ],
    }

async def prepare_answer(state: ShopState) -> ShopState:
    state.update(
        await classify_intent(state)
    )

    intent = state["intent"]

    if intent == "product_search":
        state.update(
            await product_search(state)
        )

    elif intent == "product_question":
        state.update(
            await product_question(state)
        )

    elif intent == "general_chat":
        state.update(
            await general_chat(state)
        )

    return state

# Notice that this function is not a graph node.
# It's a streaming service function.
async def stream_answer(state: ShopState):

    last_message = state["messages"][-1]

    prompt = f"""
You are an AI shopping assistant.

Answer the user's question using ONLY the supplied store context.

STORE CONTEXT:
{state.get("context", "")}

PRODUCTS:
{state.get("products", [])}

USER QUESTION:
{last_message.content}

Rules:
- Never invent product names.
- Never invent prices.
- Never invent specifications.
- Never claim a product exists unless it appears in the supplied information.
- If the information is insufficient, say so.
- Do not mention internal APIs, databases, retrieval, or LangGraph.
- Be concise and helpful.
"""

    async for chunk in llm.astream(prompt):

        if chunk.content:
            yield chunk.content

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