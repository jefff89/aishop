from pydantic import BaseModel, Field
from typing import Literal
from app.services.llm import llm


class ProductQuestion(BaseModel):
    product_query: str = Field(
        description="The product name, brand, or product description mentioned by the user."
    )

    question: str = Field(
        description="The specific information the user wants to know."
    )

    knowledge_type: Literal[
        "product",
        "store_policy",
    ]


PRODUCT_QUESTION_PROMPT = """
Extract information from the user's shopping question.

Determine:

1. product_query:
   The product name, brand, or product description mentioned.
   If the question is about a store policy rather than a product,
   use an empty string.

2. question:
   The actual question the user wants answered.

3. knowledge_type:
   Choose exactly one:
   - product: information about a specific product
   - store_policy: returns, shipping, warranty, payment,
     or other store policies

Do not answer the question.

User message:
{message}
"""


product_question_llm = llm.with_structured_output(ProductQuestion)


async def extract_product_question(message: str) -> ProductQuestion:
    return await product_question_llm.ainvoke(
        PRODUCT_QUESTION_PROMPT.format(message=message)
    )