import os
from dotenv import load_dotenv
from typing import Literal

from langgraph.graph import (
    END,
    START,
    MessagesState,
    StateGraph,
)

from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver

from app.services.intent import intent_classifier

from app.services.llm import llm

from app.services.tools import (
    ProductSearchParams,
    search_store_products,
)

from app.prompts.product_search_prompt import (
    PRODUCT_SEARCH_PROMPT,
    normalize_search_params,
)

from app.services.product_question import (
    extract_product_question,
)

from app.services.product_api import (
    find_product,
)

from app.rag.retriever import (
    retrieve_documents,
    documents_to_context,
)

from app.services.recommendation_ranking.recommendation import (
    extract_ranking_preferences,
    RankingPreferences,
    ResolvedRankingPreferences,
)

from app.services.recommendation_ranking.resolve_preferences import (
    resolve_ranking_preferences,
)

from app.services.recommendation_ranking.ranking_engine import (
    create_ranking_engine,
)

from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)

load_dotenv()

RANKING_STRATEGY = os.getenv(
    "RANKING_STRATEGY",
    "deterministic",
).lower()

if RANKING_STRATEGY not in {"deterministic", "ml"}:
    raise ValueError(
        f"Unsupported RANKING_STRATEGY: {RANKING_STRATEGY}. "
        "Expected 'deterministic' or 'ml'."
    )

ML_RANKING_MODEL = None

if RANKING_STRATEGY == "ml":
    ML_RANKING_MODEL = MLRankingModel.load(
        "models/ranking/ranking_model.txt"
    )

class ShopState(MessagesState):

    intent: Literal[
        "product_search",
        "product_question",
        "general_chat",
    ]

    context: str

    # Candidates returned by NestJS.
    products: list[dict]

    # Preferences extracted from the user's request.
    ranking_preferences: dict

    # Preferences resolved against the actual
    # candidate product attributes.
    resolved_ranking_preferences: dict

    # Candidates after recommendation ranking.
    ranked_products: list[dict]

    # exact 5 products shown to user
    recommended_products: list[dict]

# ---------------------------------------------------------
# PRODUCT SEARCH LLM
# ---------------------------------------------------------

product_search_llm = llm.with_structured_output(
    ProductSearchParams
)


# ---------------------------------------------------------
# INTENT
# ---------------------------------------------------------


async def classify_intent(state: ShopState):

    messages = state["messages"]
    last_message = messages[-1]

    history = "\n".join(
        f"{message.type}: {message.content}"
        for message in messages[:-1]
    )

    previous_products = state.get(
        "recommended_products",
        [],
    )

    product_context = "\n".join(
        f"- {product.get('name')}: "
        f"${product.get('price')}"
        for product in previous_products
    )

    result = await intent_classifier.ainvoke({
        "message": last_message.content,
        "history": history,
        "previous_products": product_context,
    })

    print(f"\n=== HISTORY ===\n{history}")
    print(f"\n=== PREVIOUS PRODUCTS ===\n{product_context}")
    print(f"\n=== INTENT ===\n{result.intent}\n")

    return {
        "intent": result.intent,
    }



def route_intent(
    state: ShopState,
):

    return state["intent"]


# ---------------------------------------------------------
# PRODUCT SEARCH
# ---------------------------------------------------------

async def product_search(
    state: ShopState,
):

    last_message = state["messages"][-1]

    print(f"\n=== QUESTION ===\n{last_message.content}\n")


    params = await product_search_llm.ainvoke(
        PRODUCT_SEARCH_PROMPT
        + last_message.content
    )

    params = normalize_search_params(
        params
    )

    search_params = params.model_dump()

    # Retrieve a larger candidate pool than we
    # eventually show to the user.
    search_params["limit"] = 20

    print("\n=== PRODUCT SEARCH PARAMS ===")
    print(params)
    print(search_params)

    products = await search_store_products.ainvoke(
        search_params
    )

    print("\n=== CANDIDATES ===")
    print(
        f"Retrieved {len(products)} products"
    )

    for product in products:

        print(
            product["name"],
            product["price"],
        )

    return {
        "products": products,
    }


# ---------------------------------------------------------
# EXTRACT RANKING PREFERENCES
# ---------------------------------------------------------

async def extract_preferences(
    state: ShopState,
):

    last_message = state["messages"][-1]

    preferences = await extract_ranking_preferences(
        last_message.content
    )

    print("\n=== RANKING PREFERENCES ===")
    print(preferences)

    print(
        preferences.model_dump()
    )

    return {
        "ranking_preferences": (
            preferences.model_dump()
        ),
    }


# ---------------------------------------------------------
# RESOLVE SEMANTIC PREFERENCES
# ---------------------------------------------------------

async def resolve_preferences(
    state: ShopState,
):

    products = state.get(
        "products",
        [],
    )

    preferences = RankingPreferences(
        **state["ranking_preferences"]
    )

    print(
        "\n=== RESOLVING PREFERENCES ==="
    )

    print(
        "Semantic preferences:",
        preferences.semantic_preferences,
    )

    resolved = await resolve_ranking_preferences(
        products,
        preferences,
    )

    print(
        "\n=== RESOLVED RANKING PREFERENCES ==="
    )

    print(resolved)

    return {
        "resolved_ranking_preferences": (
            resolved.model_dump()
        ),
    }


# ---------------------------------------------------------
# RANK PRODUCTS
# ---------------------------------------------------------

async def rank_products_node(
    state: ShopState,
):
    products = state.get(
        "products",
        [],
    )

    preferences = ResolvedRankingPreferences(
        **state[
            "resolved_ranking_preferences"
        ]
    )

    ranking_engine = create_ranking_engine(
        strategy=RANKING_STRATEGY,
        model=ML_RANKING_MODEL,
    )

    ranking_result = ranking_engine.rank(
        products,
        preferences,
    )

    ranked = ranking_result.ranked_products

    print("\n=== STRATEGY ===")
    print(RANKING_STRATEGY)

    print("\n=== ACTUAL RANKED PRODUCTS ===")

    for index, product in enumerate(ranked, start=1):
        print(
            f"{index}. "
            f"{product.get('name')} "
            f"| price={product.get('price')} "
            f"| weight={(product.get('attributes') or {}).get('weight')}"
        )

    print("\n=== RANKING DIAGNOSTICS ===")

    for candidate in ranking_result.diagnostics.candidates[:5]:
        print(
            f"{candidate.rank}. "
            f"{candidate.product_name}"
            + (
                f" | score={candidate.score:.4f}"
                if candidate.score is not None
                else ""
            )
            + f" | id={candidate.product_id}"
            + (
                f" | reasons={'; '.join(candidate.reasons)}"
                if candidate.reasons
                else ""
            )
        )

    return {
        "ranked_products": ranked,
        "recommended_products": ranked[:5],
    }


# ---------------------------------------------------------
# PRODUCT QUESTION / RAG
# ---------------------------------------------------------


async def product_question(state: ShopState):

    last_message = state["messages"][-1]

    previous_products = state.get(
        "recommended_products",
        [],
    )

    extracted = await extract_product_question(
        last_message.content
    )

    # If the user explicitly mentions another product,
    # retrieve that product. Otherwise, use previous results.
    if extracted.product_query:
        products = await find_product(
            extracted.product_query
        )
    else:
        products = previous_products

    # Product specifications can come directly from SQL results.
    # Avoid unrelated Chroma results when we already have
    # the actual recommended products.
    if previous_products and extracted.knowledge_type == "product":
        documents = []
    else:
        documents = await retrieve_documents(
            query=extracted.question,
            k=4,
            score_threshold=0.7,
            metadata_filter={
                "type": extracted.knowledge_type
            },
        )

    context = documents_to_context(documents)

    print("\n=== PRODUCT QUESTION ===")
    print(f"Question: {extracted.question}")
    print(f"Products: {len(products)}")
    print(f"Context: {context}")

    return {
        "products": products,
        "context": context,
    }


# ---------------------------------------------------------
# GENERAL CHAT
# ---------------------------------------------------------

async def general_chat(
    state: ShopState,
):

    return {
        "context": "",
    }

# It doesn't classify intent, search products, retrieve RAG documents, or generate another response.
# It simply says:
# "Run my existing graph and give me the text chunks produced by generate_answer."

def product_search_reply(product_count: int) -> str:
    """Deterministic reply for the product_search intent.

    The ranking pipeline already picked the exact products shown as
    cards, so this text is built from a fixed template instead of the
    LLM — the model never gets a chance to suggest products that are
    not part of that ranked list.
    """

    if product_count == 0:
        return (
            "I couldn't find any products matching your search."
        )

    return (
        f"Here are the top {product_count} picks for your search."
    )



async def stream_graph(
    messages: list,
    thread_id: str,
):
    ranked_products = []
    intent = None

    if not messages:
        raise ValueError("At least one message is required.")

    # With a checkpointer, submit only the latest message.
    # Previous messages are already stored in graph state.
    latest_message = messages[-1]

    config = {
        "configurable": {
            "thread_id": thread_id,
        }
    }

    async for event in shop_graph.astream_events(
        {
            "messages": [latest_message],
        },
        config=config,
        version="v2",
    ):
        event_type = event["event"]
        event_name = event["name"]

        if (
            event_type == "on_chain_end"
            and event_name == "classify_intent"
        ):
            output = event["data"].get("output", {})
            intent = output.get("intent")
            continue

        if (
            event_type == "on_chain_end"
            and event_name == "rank_products"
        ):
            output = event["data"].get("output", {})
            ranked_products = output.get(
                "ranked_products",
                [],
            )
            continue

        if (
            event_type == "on_chat_model_stream"
            and event_name == "generate_answer"
        ):
            chunk = event["data"]["chunk"]

            if chunk.content:
                yield {
                    "type": "text",
                    "content": chunk.content,
                }

    # Deterministic response for product searches.
    if intent == "product_search":
        yield {
            "type": "text",
            "content": product_search_reply(
                len(ranked_products[:5])
            ),
        }

    # Return product cards only for a new product search.
    if intent == "product_search":
        yield {
            "type": "products",
            "products": ranked_products[:5],
        }

# ---------------------------------------------------------
# GENERATE ANSWER
# ---------------------------------------------------------

async def generate_answer(
    state: ShopState,
):

    print(
        "\n=== GENERATE ANSWER START ==="
    )

    last_message = state["messages"][-1]
    history = [message.content for message in state["messages"][:-1]]
 

    if state.get("intent") == "product_search":
        products = state.get("recommended_products", [])
    elif state.get("intent") == "product_question":
        products = state.get("products", [])[:5]
    else:
        products = []

    # product_search: the ranking pipeline already selected the
    # exact products to show. Reply from a fixed template instead
    # of calling the LLM so it cannot add extra suggestions that
    # are not part of the ranked product data.
    if state.get("intent") == "product_search":
        return {
            "messages": [
                AIMessage(
                    content=product_search_reply(
                        len(products),
                    ),
                ),
            ],
        }



    prompt = f"""
You are an AI shopping assistant.

Answer the user's question using ONLY the supplied store context and products.

If provided store context and products are not available, be a friendly shopping assistant and continue general chat.

You can use history to remember the history of a chat for more fine tuned answer.

STORE CONTEXT:
{state.get("context", "")}
{print("----STORE CONTEXT----\n")}
{ print(f'\n{state.get("context", "")}\n')}


PRODUCTS:
{products}
{print("----PRODUCTS----\n")}
{ print(f'\n{products}\n')}


USER QUESTION:
{last_message.content}
{print("----USER QUESTION----\n")}
{ print(f'\n{last_message.content}\n')}

HISTORY:
{history}
{print("----HISTORY----\n")}
{print(f"\n {history}\n")}

Rules:

- Never invent product names.
- Never invent prices.
- Never invent specifications.
- Never claim a product exists unless it appears
  in the supplied information.
- Recommend products in the order provided.
- If the information is insufficient, say so.
- Be concise and helpful.
- Do not mention internal APIs.
- Do not mention databases.
- Do not mention LangGraph.
- Do not mention ranking algorithms.
- Do not mention implementation details.
"""

    print(
        "=== CALLING LLM ==="
    )

    response = await llm.ainvoke(
        prompt,
        config={
            "run_name": "generate_answer",
        },
    )

    print(
        "=== LLM FINISHED ==="
    )

    return {
        "messages": [response],
    }


# ---------------------------------------------------------
# GRAPH
# ---------------------------------------------------------

builder = StateGraph(
    ShopState
)


builder.add_node(
    "classify_intent",
    classify_intent,
)

builder.add_node(
    "product_search",
    product_search,
)

builder.add_node(
    "extract_preferences",
    extract_preferences,
)

builder.add_node(
    "resolve_preferences",
    resolve_preferences,
)

builder.add_node(
    "rank_products",
    rank_products_node,
)

builder.add_node(
    "product_question",
    product_question,
)

builder.add_node(
    "general_chat",
    general_chat,
)

builder.add_node(
    "generate_answer",
    generate_answer,
)


# ---------------------------------------------------------
# EDGES
# ---------------------------------------------------------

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


builder.add_edge(
    "product_search",
    "extract_preferences",
)


builder.add_edge(
    "extract_preferences",
    "resolve_preferences",
)


builder.add_edge(
    "resolve_preferences",
    "rank_products",
)


builder.add_edge(
    "rank_products",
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

checkpointer = InMemorySaver()

shop_graph = builder.compile(
    checkpointer=checkpointer,
)

# ---------------------------------------------------------
# OPTIONAL GRAPH IMAGE
# ---------------------------------------------------------

# from pathlib import Path

# png = shop_graph.get_graph().draw_mermaid_png()

# Path("graph.png").write_bytes(png)

# for running the graph.py and generatrin the image
# uv run python -m app.services.graph