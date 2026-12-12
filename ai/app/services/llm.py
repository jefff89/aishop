from langchain_ollama import ChatOllama
# from langchain.chat_models import init_chat_model
from langchain_core.prompts import ChatPromptTemplate
from app.services.tools import search_store_products
from dotenv import load_dotenv
import os

# ------------------------------------------------------------
# for openRouter
# load_dotenv()


# OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
# OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")


# if not OPENROUTER_API_KEY or not OPENROUTER_API_KEY.startswith("sk-or-"):
#     raise ValueError("Invalid OPENROUTER_API_KEY")

# llm = init_chat_model(
#     "baidu/ernie-5.5-flash-preview:free",
#     model_provider="openai",
#     base_url=OPENROUTER_BASE_URL,
#     api_key=OPENROUTER_API_KEY,
#     temperature=0
# )
# --------------------------------------------------------------------------
# for ollama
# llm = init_chat_model("ollama:qwen2.5:1.5b", temperature=0)
llm = ChatOllama(
    # model="llama3.2:1b",
    model="qwen2.5-coder:0.5b",
    # model="qwen2.5:1.5b",
    # model="qwen3:latest",
    temperature=0,
    num_ctx=2048,
    num_predict=384,
    think=False,
    base_url=os.getenv(
        "OLLAMA_BASE_URL",
        "http://localhost:11434",
    ),
)
# bind_tools() does not execute the tool.
llm_with_tools = llm.bind_tools([
    search_store_products,
])

shop_prompt = ChatPromptTemplate.from_messages([
    (
        "system",
        """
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
""",
    ),
    ("human", "{question}"),
])


shop_chain = shop_prompt | llm