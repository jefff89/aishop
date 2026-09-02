from fastapi import FastAPI
from ollama import AsyncClient
from pydantic import BaseModel


app = FastAPI(
    title="Shop AI Service",
    version="1.0.0",
)


ollama = AsyncClient(
    host="http://localhost:11434",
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

    response = await ollama.chat(
        model="gemma3:latest",
        messages=[
            {
                "role": message.role,
                "content": message.content,
            }
            for message in request.messages
        ],
    )

    return {
        "message": response["message"]["content"],
    }

#adding package
# uv add package-name

#run fastApi
# uv run uvicorn app.main:app --reload --port 8000

#run python
# uv run python