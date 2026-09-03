from pydantic import BaseModel, Field
from app.services.llm import llm


class ProductQuestion(BaseModel):
    product_query: str = Field(
        description="The product name, brand, or product description mentioned by the user."
    )

    question: str = Field(
        description="The specific information the user wants to know."
    )


PRODUCT_QUESTION_PROMPT = """
Extract product-question information from the user's message.

The user is asking a question about a product or products.

Extract:
1. The product they are asking about.
2. The actual question they want answered.

Do not answer the question.

User message:
{message}
"""


product_question_llm = llm.with_structured_output(ProductQuestion)


async def extract_product_question(message: str) -> ProductQuestion:
    return await product_question_llm.ainvoke(
        PRODUCT_QUESTION_PROMPT.format(message=message)
    )