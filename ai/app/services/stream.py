import json
from typing import AsyncIterator


def encode_sse(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


async def ui_message_stream(
    event_stream,
    message_id: str,
):
    text_id = f"{message_id}-text"

    yield encode_sse({
        "type": "start",
        "messageId": message_id,
    })

    yield encode_sse({
        "type": "text-start",
        "id": text_id,
    })

    async for event in event_stream:

        if event["type"] == "text":

            text = event["content"]

            if not text:
                continue

            yield encode_sse({
                "type": "text-delta",
                "id": text_id,
                "delta": text,
            })

        elif event["type"] == "products":

            yield encode_sse({
                "type": "data-products",
                "data": event["products"],
            })

    yield encode_sse({
        "type": "text-end",
        "id": text_id,
    })

    yield encode_sse({
        "type": "finish",
    })

    yield "data: [DONE]\n\n"