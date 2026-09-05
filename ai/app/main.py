from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.responses import StreamingResponse
import json
from langchain_core.messages import AIMessage, HumanMessage

from app.services.graph import shop_graph
from app.services.product_api import search_products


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

    async def event_generator():

        async for event in shop_graph.astream_events(
            {
                "messages": messages,
            },
            version="v2",
        ):

            event_type = event["event"]

            if event_type == "on_chat_model_stream":
                chunk = event["data"]["chunk"]

                content = getattr(
                    chunk,
                    "content",
                    "",
                )

                if content:
                    yield (
                        json.dumps({
                            "type": "text-delta",
                            "text": content,
                        })
                        + "\n"
                    )

    return StreamingResponse(
        event_generator(),
        media_type="application/x-ndjson",
    )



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