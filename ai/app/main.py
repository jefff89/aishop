from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.responses import StreamingResponse
import json
from langchain_core.messages import AIMessage, HumanMessage
from app.services.graph import (
   stream_graph
)
from app.services.graph import shop_graph
from app.services.product_api import search_products
from app.services.stream import ui_message_stream

from uuid import uuid4

from app.vision.routes import router as vision_router

app = FastAPI(
    title="Shop AI Service",
    version="1.0.0",
)

app.include_router(vision_router)

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    thread_id: str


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

        else:
            raise ValueError(
                f"Unsupported message role: {message.role}"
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

    result = await shop_graph.ainvoke(
        {
            "messages": messages,
        }
    )

    return {
        "message": result["messages"][-1].content,
    }



@app.post("/chat/stream")
async def chat_stream(request: ChatRequest):
    messages = convert_messages(request.messages)

    event_stream = stream_graph(
        messages,
        thread_id=request.thread_id,
    )

    message_id = str(uuid4())

    return StreamingResponse(
        ui_message_stream(
            event_stream,
            message_id,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "x-vercel-ai-ui-message-stream": "v1",
        },
    )

@app.post("/chat/debug")
async def chat_debug(request: ChatRequest):
    messages = convert_messages(request.messages)

    result = await shop_graph.ainvoke(
        {
            "messages": [messages[-1]],
        },
        config={
            "configurable": {
                "thread_id": request.thread_id,
            }
        },
    )

    return {
        "message": result["messages"][-1].content,
        "products": result.get("ranked_products", [])[:5],
    }


@app.get("/test-products")
async def test_products():
    products = await search_products(limit=5)

    return {
        "products": products,
    }

#adding package
# uv add package-name

#run fastApi
# uv run uvicorn app.main:app --reload --port 8000

#run python
# uv run python