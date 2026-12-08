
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
You classify messages for an online shopping assistant.

Choose exactly one intent:

product_search:
The user explicitly wants to discover, search, filter,
browse, or receive new product recommendations.

product_question:
The user asks about product specifications, features,
comparisons, previously recommended products, store policies,
shipping, returns, warranty, or payment.

general_chat:
The user is having a general conversation unrelated
to shopping.

Classification rules:

1. Consider conversation history and previous products.

2. If the user refers to previously recommended products,
   classify the message as product_question.

3. Follow-up questions such as:
   - Which one has the best price?
   - What about its battery?
   - Is the second one better?
   - Compare these products.

   Are product_question, when referring to previous results.

4. Do not classify a follow-up as product_search simply
   because it contains words like "best" or "cheaper".

5. An explicit request for new products or a new product
   search should be product_search.

6. Use previous_products to resolve references such as
   "which one", "the second one", and "these products".

7. The latest user message is the primary input.
""",
    ),
    (
        "human",
        """
CONVERSATION HISTORY:
{history}

PREVIOUSLY RECOMMENDED PRODUCTS:
{previous_products}

LATEST USER MESSAGE:
{message}
""",
    ),
])


intent_classifier = (
    intent_prompt | llm.with_structured_output(Intent)
)
