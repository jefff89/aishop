                    ┌──────────────────────┐
                    │      Next.js         │
                    │      useChat()       │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │       NestJS         │
                    │       /ai/chat       │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │      FastAPI         │
                    │     /chat/stream     │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │     LangGraph        │
                    │                      │
                    │ classify_intent      │
                    │        ↓              │
                    │ search / RAG / chat  │
                    │        ↓              │
                    │ generate_answer      │
                    └──────────┬───────────┘
                               │
                         LLM stream events
                               │
                               ▼
                    ┌──────────────────────┐
                    │     stream.py        │
                    │    AI SDK adapter    │
                    └──────────┬───────────┘
                               │
                               ▼
                           Next.js


    "LangGraph owns the complete shopping-agent workflow. The synchronous API invokes the graph to completion, while the streaming API consumes the same graph's execution events and adapts the model tokens to the Vercel AI SDK protocol."
