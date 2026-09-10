from langchain.chat_models import init_chat_model
from langchain_core.prompts import ChatPromptTemplate
from app.services.tools import search_store_products

llm = init_chat_model("ollama:gemma3", temperature=0)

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