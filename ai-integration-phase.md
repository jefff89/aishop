Open the preview side-by-side: Press Ctrl + K V

Open the preview in a full tab: Press Ctrl + Shift + V

# AI Shopping Assistant Integration — Phase Summary

## 1. Overview

This phase integrated the shop frontend, NestJS backend, and Python AI service into one end-to-end shopping assistant.

The final architecture is:

```text
Next.js Frontend
      │
      │ chat request / streaming response
      ▼
NestJS Backend
      │
      │ /ai/chat
      ▼
Python FastAPI AI Service
      │
      ▼
LangGraph
      │
      ├── classify_intent
      │       │
      │       ├── product_search
      │       │       └── NestJS /products/search
      │       │
      │       ├── product_question
      │       │       ├── product lookup
      │       │       └── RAG retriever
      │       │
      │       └── general_chat
      │
      ▼
generate_answer
      │
      ▼
LLM
      │
      ▼
AI SDK streaming adapter
      │
      ▼
NestJS
      │
      ▼
Next.js
```

The key architectural decision is that **LangGraph is the single source of truth for the AI workflow**. Both synchronous and streaming execution use the same graph.

---

# 2. Services and Responsibilities

## Next.js — Presentation Layer

The frontend is responsible for:

- Chat UI
- Capturing user messages
- Sending chat messages to the backend
- Receiving streamed assistant responses
- Rendering the conversation
- Later: rendering structured product cards/results

The frontend does **not** contain product-search business logic or RAG logic.

Its job is presentation and interaction.

---

## NestJS — Application / Catalog Backend

NestJS remains the main shop backend.

Important responsibilities:

- Product catalog
- Product search
- PostgreSQL/database access
- Product entities and relationships
- Business rules
- AI gateway endpoint
- Forwarding AI chat requests between frontend and Python

### AI controller

The AI endpoint is exposed through:

```text
POST /ai/chat
```

The controller delegates to:

```text
AiService.chat()
```

The NestJS AI service acts as the bridge between the frontend and Python AI service.

### Catalog endpoint

The catalog search endpoint is:

```text
GET /products/search
```

It handles structured search parameters such as:

```text
query
minPrice
maxPrice
minRating
limit
```

Catalog filtering remains in PostgreSQL/NestJS rather than the vector database.

---

# 3. Product Data Model

The product domain contains:

```text
Product
  │
  ├── ProductVariant[]
  ├── Category
  └── Tag[]
```

Important `Product` fields include:

- id
- name
- slug
- description
- basePrice
- totalStock
- isActive
- primaryImageUrl
- rating
- reviewCount
- attributes
- createdAt
- updatedAt

Product variants contain:

- SKU
- options
- price
- stock
- reservedStock
- active state
- variant images

### Price resolution

The catalog uses a price expression that prefers:

1. product `basePrice`
2. otherwise the minimum active variant price

Conceptually:

```text
COALESCE(
    product.basePrice,
    MIN(active_variant.price)
)
```

This means catalog search can filter and return a usable product price without loading every variant relation.

---

# 4. Public Catalog vs AI Search

Two different concepts were kept separate.

## Catalog retrieval

The catalog endpoint is responsible for real product data:

```text
/products
/products/search
```

This is authoritative for:

- Product existence
- Price
- Rating
- Catalog metadata
- Availability-related information

## RAG

RAG is responsible for answering knowledge-oriented questions about products.

For example:

```text
"Does the Dell Inspiron 15 support 16 GB RAM?"

"Is the Dell Inspiron 15 suitable for university students?"

"What storage does this laptop have?"
```

RAG should not become the source of truth for:

- Current price
- Stock
- Catalog filtering
- Product availability

This separation prevents hallucinated or stale catalog information.

---

# 5. Python AI Service

The Python service uses FastAPI.

Important endpoints:

```text
GET  /health
POST /chat
POST /chat/stream
```

The service is responsible for:

- Converting API messages into LangChain messages
- Running the LangGraph workflow
- Product-search parameter extraction
- Calling NestJS product APIs
- RAG retrieval
- Answer generation
- Streaming LLM output

---

# 6. LangGraph Workflow

The graph is the central AI orchestration layer.

```text
START
  │
  ▼
classify_intent
  │
  ├───────────────┬─────────────────┐
  ▼               ▼                 ▼
product_search product_question general_chat
  │               │                 │
  └───────────────┴─────────────────┘
                  │
                  ▼
           generate_answer
                  │
                  ▼
                 END
```

This gives the system a clear separation between:

1. Understanding the user's intent
2. Gathering the appropriate information
3. Generating the final response

---

# 7. Intent Classification

The `classify_intent` node analyzes the latest user message.

Current supported intents:

```text
product_search
product_question
general_chat
```

Examples:

```text
"Show me laptops under $800"
        ↓
product_search
```

```text
"Does the Dell Inspiron 15 support 16 GB RAM?"
        ↓
product_question
```

```text
"Hello"
        ↓
general_chat
```

The result determines which LangGraph branch executes.

---

# 8. Product Search Flow

For:

```text
"Show me laptops under $800"
```

the flow is:

```text
User message
    │
    ▼
classify_intent
    │
    ▼
product_search
    │
    ▼
LLM parameter extraction
    │
    ▼
{
    query: "laptops",
    min_price: null,
    max_price: 800,
    min_rating: null,
    limit: 10
}
    │
    ▼
search_store_products
    │
    ▼
NestJS /products/search
    │
    ▼
PostgreSQL
    │
    ▼
real catalog products
    │
    ▼
generate_answer
```

The important point is that the LLM does **not invent the products**.

It only extracts search criteria.

The actual products come from the NestJS catalog API.

---

# 9. Catalog Search Semantics

A problem was discovered during integration.

A query such as:

```text
laptops
```

initially matched products whose descriptions merely mentioned laptops.

For example:

```text
Samsung T7 Portable SSD
```

could match because its description said it was suitable for laptops.

That was incorrect.

The catalog search was changed to recognize category queries.

For example:

```text
laptop
laptops
notebook
notebooks
```

are mapped to the catalog category:

```text
laptop
```

The database then effectively performs:

```text
category = laptop
AND price <= 800
```

instead of simply searching for the word `laptops` inside arbitrary descriptions.

This keeps catalog semantics in the catalog layer rather than asking the LLM to fix bad database results.

---

# 10. Product Question Flow

For a knowledge question:

```text
"Is the Dell Inspiron 15 suitable for university students?"
```

the flow is:

```text
User message
    │
    ▼
classify_intent
    │
    ▼
product_question
    │
    ├── product identification / lookup
    │
    └── RAG retrieval
             │
             ▼
        Chroma retriever
             │
             ▼
        relevant documents
             │
             ▼
          context
             │
             └──────────────┐
                            ▼
                     generate_answer
```

The product lookup provides authoritative catalog information.

The RAG context provides descriptive/knowledge information.

---

# 11. RAG Architecture

The RAG layer consists of:

```text
Product data
    │
    ▼
Document creation
    │
    ▼
Text splitting
    │
    ▼
Embeddings
    │
    ▼
Chroma
    │
    ▼
Retriever
    │
    ▼
Relevant documents
    │
    ▼
Answer generation
```

The project uses an embedding model and Chroma vector storage.

Documents contain metadata such as:

```text
type
product_name
product_id
brand
source_id
```

Example:

```json
{
  "type": "product",
  "product_name": "Dell Inspiron 15 Laptop",
  "brand": "Dell",
  "product_id": "8755bd35-30b4-4aa5-bf8b-a030ea342eaa"
}
```

---

# 12. Metadata-Aware Retrieval

Retrieval was improved so that RAG can distinguish document types.

For product questions:

```text
type = product
```

can be used as a metadata filter.

This prevents unrelated store-policy documents from being retrieved for product questions.

The retrieval process also includes:

1. similarity retrieval
2. similarity threshold
3. metadata filtering
4. document deduplication

Example observed flow:

```text
Retrieved: 4
After threshold: 1
After deduplication: 1
```

This is important because a vector database can otherwise return several nearly identical documents.

---

# 13. Incremental / Idempotent RAG Ingestion

The ingestion layer was designed so documents have stable identifiers.

A product document can use:

```text
source_id
```

or:

```text
product_id
```

as its logical identity.

Chunk IDs are derived from that identity:

```text
product-123-chunk-0
product-123-chunk-1
...
```

This allows the ingestion process to identify existing documents and avoid blindly creating duplicates every time ingestion runs.

The vector-store-specific operations were also moved behind explicit RAG-layer functions rather than exposing Chroma collection operations throughout the application.

---

# 14. Answer Generation

The `generate_answer` node is the final reasoning/presentation stage.

It receives:

```text
User question
Products
RAG context
```

and instructs the LLM to use only supplied information.

Important rules include:

```text
- Never invent product names.
- Never invent prices.
- Never invent specifications.
- Never claim a product exists unless supplied.
- Treat catalog products as authoritative.
- Use RAG context for knowledge questions.
- If information is insufficient, say so.
```

This is an important defense against hallucinated ecommerce data.

---

# 15. Streaming Architecture

The final architecture uses **one LangGraph workflow** for both normal and streaming execution.

## Non-streaming

```text
POST /chat
    │
    ▼
shop_graph.ainvoke()
    │
    ▼
complete graph result
```

## Streaming

```text
POST /chat/stream
    │
    ▼
shop_graph.astream_events()
    │
    ▼
generate_answer LLM events
    │
    ▼
text chunks
    │
    ▼
AI SDK adapter
    │
    ▼
SSE stream
```

This avoids maintaining separate AI execution pipelines.

---

# 16. AI SDK Streaming Adapter

The Python `stream.py` module converts generated text chunks into the UI-message streaming format expected by the frontend.

Its responsibility is intentionally narrow:

```text
LLM text chunks
      ↓
AI SDK UI-message stream
```

It emits events such as:

```text
start
text-start
text-delta
text-end
finish
[DONE]
```

The adapter does not know about:

- Products
- PostgreSQL
- RAG
- Intent classification
- NestJS
- LangGraph business logic

This keeps the streaming transport separate from AI orchestration.

---

# 17. Final End-to-End Streaming Flow

The completed flow is:

```text
┌──────────────────────────┐
│        Next.js           │
│                          │
│       Chat UI            │
└────────────┬─────────────┘
             │
             │ POST /ai/chat
             ▼
┌──────────────────────────┐
│         NestJS           │
│                          │
│       AiController       │
│            ↓             │
│        AiService         │
└────────────┬─────────────┘
             │
             │ stream request
             ▼
┌──────────────────────────┐
│       Python FastAPI     │
│                          │
│      /chat/stream        │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│        LangGraph         │
│                          │
│   classify_intent        │
│          ↓               │
│   ┌──────┼─────────┐     │
│   ▼      ▼         ▼     │
│ search question   chat   │
│   └──────┼─────────┘     │
│          ▼               │
│   generate_answer        │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│           LLM            │
│                          │
│     streamed tokens      │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│       stream.py          │
│                          │
│    AI SDK SSE adapter    │
└────────────┬─────────────┘
             │
             ▼
        NestJS
             │
             ▼
        Next.js
             │
             ▼
       Chat interface
```

---

# 18. Example: Product Search

User:

```text
Show me laptops under $800
```

Processing:

```text
Next.js
  ↓
NestJS
  ↓
Python
  ↓
classify_intent
  ↓
product_search
  ↓
extract:
    query = laptops
    max_price = 800
  ↓
search_store_products
  ↓
NestJS /products/search
  ↓
PostgreSQL
  ↓
actual laptop products
  ↓
generate_answer
  ↓
LLM
  ↓
stream
  ↓
Next.js
```

The critical rule is:

```text
LLM decides WHAT to search for.
Database decides WHICH products actually exist.
```

---

# 19. Example: Product Question

User:

```text
Does the Dell Inspiron 15 support 16 GB RAM?
```

Processing:

```text
Next.js
  ↓
NestJS
  ↓
Python
  ↓
classify_intent
  ↓
product_question
  ↓
find product
  ↓
RAG retrieval
  ↓
metadata filtering
  ↓
similarity threshold
  ↓
deduplication
  ↓
context
  ↓
generate_answer
  ↓
LLM
  ↓
stream
  ↓
Next.js
```

The answer is grounded in retrieved product information rather than relying on the LLM's pretrained knowledge.

---

# 20. Important Architectural Boundaries

The system deliberately separates responsibilities.

| Concern                             | Owner               |
| ----------------------------------- | ------------------- |
| Chat UI                             | Next.js             |
| HTTP gateway                        | NestJS              |
| Catalog/database                    | NestJS + PostgreSQL |
| Product search                      | NestJS              |
| Intent classification               | Python AI           |
| AI orchestration                    | LangGraph           |
| Product search parameter extraction | Python AI           |
| Product-question retrieval          | Python RAG          |
| Vector storage                      | Chroma              |
| Embeddings                          | Embedding model     |
| Answer generation                   | LLM                 |
| Streaming adaptation                | Python `stream.py`  |
| Final presentation                  | Next.js             |

This separation makes the system easier to test, explain, and extend.

---

# 21. Hallucination Prevention

Several safeguards were introduced.

### Catalog grounding

The LLM does not directly invent catalog products.

Instead:

```text
LLM
 ↓
search parameters
 ↓
NestJS catalog
 ↓
real products
```

### Answer grounding

The final prompt explicitly tells the model:

```text
Never invent product names.
Never invent prices.
Never invent specifications.
```

### RAG grounding

Product-question answers are based on retrieved documents.

### Catalog/RAG separation

Price and stock remain outside the vector database.

This is especially important because vector retrieval is not a suitable source of truth for transactional catalog information.

---

# 22. Debugging Lessons From This Phase

Several useful architectural issues were found and corrected.

## Wrong product results

A search for:

```text
laptops
```

returned:

```text
SSD
Power Bank
USB-C Charger
```

because descriptions mentioned laptops.

Fix:

```text
category-aware catalog search
```

## Missing graph state

`generate_answer` initially accessed:

```python
state["context"]
```

even when the branch had not populated it.

Fix:

```python
state.get("context", "")
state.get("products", [])
```

This makes optional graph state safe across branches.

## Duplicate execution paths

Initially:

```text
/chat
    → graph

/chat/stream
    → separate preparation/streaming pipeline
```

This was replaced with:

```text
/chat
    → shop_graph.ainvoke()

/chat/stream
    → shop_graph.astream_events()
```

Both now use the same workflow.

---

# 23. Why This Architecture Is Presentation-Ready

The project demonstrates several real-world patterns:

- Full-stack AI integration
- NestJS backend architecture
- Python AI microservice
- LangGraph orchestration
- Tool/API calling
- Structured LLM output
- RAG
- Embeddings
- Vector search
- Metadata filtering
- Similarity thresholds
- Idempotent ingestion
- Catalog/database grounding
- Hallucination prevention
- Server-sent streaming
- AI SDK integration
- Clear service boundaries

The strongest architectural principle is:

> **Use the LLM for language understanding and reasoning, but keep authoritative business data in the systems that own it.**

In this project:

```text
PostgreSQL/NestJS
    = source of truth for catalog

Chroma/RAG
    = source of retrieved product knowledge

LLM
    = language understanding + answer generation

LangGraph
    = orchestration

Next.js
    = user experience
```

---

# 24. Current Phase Status

The following pipeline is working end-to-end:

```text
Next.js
   ↓
NestJS
   ↓
Python FastAPI
   ↓
LangGraph
   ↓
Intent classification
   ↓
Product search / Product question / General chat
   ↓
NestJS catalog or RAG
   ↓
Generate answer
   ↓
LLM streaming
   ↓
AI SDK stream
   ↓
NestJS
   ↓
Next.js
```

This establishes a solid foundation for the next phase.

---

# 25. Natural Next Steps

After this integration phase, the most valuable enhancements would be:

1. **Structured product results in the UI**
   - Return product cards alongside the assistant text.
   - Display image, name, price, rating, and link.

2. **Better product search**
   - Explicit category/brand filters.
   - Better synonym handling.
   - Pagination.
   - Sorting.
   - Availability/stock filtering.

3. **Better RAG**
   - More sophisticated chunking.
   - Hybrid search.
   - Better reranking.
   - Product/variant-aware retrieval.

4. **Recommendations**
   - Combine catalog filtering with ranking.
   - Introduce recommendation-specific logic rather than relying only on semantic similarity.

5. **Conversation memory**
   - Support follow-up questions such as:
     "What about a cheaper one?"
     "Show me Dell instead."

6. **Observability**
   - Track intent, tool calls, retrieval results, latency, and failures.

7. **Evaluation**
   - Build a test set for product search accuracy, RAG grounding, and hallucination resistance.

---

# 26. One-Sentence Architecture Summary

> **Next.js provides the chat experience, NestJS owns the ecommerce domain and catalog truth, Python/LangGraph orchestrates AI behavior, RAG supplies grounded product knowledge, and the same LangGraph workflow powers both synchronous and streaming responses.**
