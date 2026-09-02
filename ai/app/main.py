from fastapi import FastAPI
from pydantic import BaseModel

from app.services.llm import shop_chain


app = FastAPI(
    title="Shop AI Service",
    version="1.0.0",
)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "ai",
    }


@app.post("/chat")
async def chat(request: ChatRequest):

    last_message = request.messages[-1]

    response = await shop_chain.ainvoke({
        "question": last_message.content,
    })

    return {
        "message": response.content,
    }

#adding package
# uv add package-name

#run fastApi
# uv run uvicorn app.main:app --reload --port 8000

#run python
# uv run python