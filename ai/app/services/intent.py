from typing import Literal

from pydantic import BaseModel
from langchain_core.prompts import ChatPromptTemplate

from app.services.llm import llm


class Intent(BaseModel):
    intent: Literal[
        "product_search",
        "product_question",
        "general_chat",
    ]


intent_prompt = ChatPromptTemplate.from_messages([
    (
        "system",
        """
You classify user messages for an online shopping assistant.

Choose exactly one intent:

product_search:
The user wants to find, filter, browse, or recommend products.

product_question:
The user asks about product information, store policies,
shipping, returns, warranty, payment, or other shopping knowledge.

general_chat:
The user is having a general conversation that does not
require product or store information.
""",
    ),
    (
        "human",
        "{message}",
    ),
])


intent_classifier = (
    intent_prompt
    | llm.with_structured_output(Intent)
)