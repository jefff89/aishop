from fastapi import FastAPI
from pydantic import BaseModel
from langchain_core.messages import AIMessage, HumanMessage
from app.services.graph import shop_graph


app = FastAPI(
    title="Shop AI Service",
    version="1.0.0",
)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]

def convert_messages(messages: list[ChatMessage]):
    result = []

    for message in messages:
        if message.role == "user":
            result.append(
                HumanMessage(content=message.content)
            )

        elif message.role == "assistant":
            result.append(
                AIMessage(content=message.content)
            )

    return result


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "ai",
    }


@app.post("/chat")
async def chat(request: ChatRequest):
    messages = convert_messages(request.messages)

    result = await shop_graph.ainvoke({
        "messages": messages,
    })

    return {
        "message": result["messages"][-1].content,
    }

#adding package
# uv add package-name

#run fastApi
# uv run uvicorn app.main:app --reload --port 8000

#run python
# uv run python