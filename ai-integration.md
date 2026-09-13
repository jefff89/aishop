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

# 27. Recommendation and Ranking Architecture

The recommendation system was added as a separate layer on top of the existing catalog retrieval flow.

Its purpose is different from ordinary product search:

```text
Product Search
    =
Which products satisfy the search criteria?

Recommendation / Ranking
    =
Which of the retrieved products best match the user's preferences?
```

The recommendation system therefore does **not** replace catalog search.

Instead, it takes a set of real products retrieved from the catalog and ranks those candidates according to the user's expressed preferences.

The overall flow is:

```text
User request
    │
    ▼
Product search / catalog retrieval
    │
    ▼
Candidate products
    │
    ▼
Preference extraction
    │
    ├── universal preferences
    │      ├── price
    │      ├── rating
    │      └── popularity
    │
    ├── concrete attribute preferences
    │
    └── semantic/use-case preferences
    │
    ▼
Preference resolution
    │
    ├── exact catalog matching in Python
    │
    └── unresolved semantic/concrete attributes
              ↓
            Gemma
              ↓
        catalog attributes
    │
    ▼
Resolved ranking preferences
    │
    ▼
Deterministic ranking
    │
    ▼
Ranked products + score breakdown
    │
    ▼
Answer generation
```

The key design principle is:

> **Search retrieves the candidate set; recommendation determines the order of the candidates.**

This keeps product existence, price, stock, and catalog filtering in the ecommerce system while allowing the AI layer to understand natural-language preferences.

---

# 28. Recommendation vs Product Search

Recommendation and product search deliberately have different responsibilities.

## Product Search

Product search answers:

```text
"What products should be considered?"
```

For example:

```text
"I want phones under $800"
```

The search layer extracts structured search parameters:

```text
query = phone
max_price = 800
```

and asks the NestJS catalog:

```text
GET /products/search
```

The database returns real products.

The LLM does not invent the candidate products.

## Recommendation

Recommendation answers:

```text
"Among these products, which ones best match the user's preferences?"
```

For example:

```text
"I want an affordable phone with a great camera and long battery life."
```

The catalog first supplies candidate phones.

The recommendation system then identifies:

```text
price → prefer_low
camera → prefer_high
battery → prefer_high
```

and ranks the retrieved products.

This separation is important because retrieval and ranking solve different problems.

---

# 29. Recommendation Pipeline

The recommendation pipeline is intentionally divided into several stages.

```text
1. Retrieve candidates
        ↓
2. Extract user preferences
        ↓
3. Resolve preferences
        ↓
4. Merge resolved preferences
        ↓
5. Score candidates
        ↓
6. Sort candidates
        ↓
7. Generate explanation
```

Each stage has a distinct responsibility.

### Stage 1 — Candidate Retrieval

The catalog/search layer retrieves real products.

For example:

```text
iPhone 16
Samsung Galaxy S25
Google Pixel 9
OnePlus 13
Samsung Galaxy A55
```

The recommendation system does not search PostgreSQL itself.

It receives the candidate products that the catalog layer has already selected.

### Stage 2 — Preference Extraction

The user's natural-language request is converted into structured preferences.

For example:

```text
"I want an affordable phone with a great camera and long battery life."
```

becomes:

```text
price:
    prefer_low / high importance

attributes:
    camera / prefer_high
    battery / prefer_high
```

### Stage 3 — Preference Resolution

Not every word used by the user necessarily corresponds directly to a catalog attribute.

For example:

```text
"great for gaming"
```

is not itself a catalog attribute.

It is represented as:

```text
gaming suitability
```

and later resolved to:

```text
processor
```

The resolver therefore bridges natural-language concepts and the actual product schema.

### Stage 4 — Merge

Resolved attributes are merged with universal preferences.

The final structure can contain:

```text
price
rating
popularity
attributes
```

This gives the ranking layer one normalized representation.

### Stage 5 — Scoring

Each candidate receives a score for every applicable preference.

The individual scores are combined into a recommendation score.

### Stage 6 — Sorting

Products are sorted by descending recommendation score.

The result is:

```text
best match
    ↓
...
    ↓
lowest match
```

### Stage 7 — Explanation

The ranking system can retain a score breakdown so the answer-generation layer can explain why a product ranked highly.

---

# 30. `recommendation.py` — Preference Models and Recommendation Data

`recommendation.py` contains the data models that represent user ranking preferences.

It defines the vocabulary used between preference extraction, preference resolution, and ranking.

The main models are:

```python
AttributePreference
SemanticPreference
UniversalPreference
RankingPreferences
ResolvedAttributePreference
ResolvedRankingPreferences
```

## `AttributePreference`

Represents a direct preference about a product attribute.

Example:

```text
camera → prefer_high
battery → prefer_high
weight → prefer_low
```

Its structure is conceptually:

```text
attribute
direction
importance
value
```

The `direction` describes whether the user prefers a lower value, higher value, or a value match.

Supported directions include:

```text
prefer_low
prefer_high
prefer_value
```

## `SemanticPreference`

Represents a broader capability, activity, or use case.

Examples:

```text
gaming suitability
photography suitability
programming suitability
travel suitability
```

For example:

```text
"great for gaming"
```

becomes:

```text
SemanticPreference(
    concept="gaming suitability",
    direction="prefer_high"
)
```

The semantic preference is intentionally not resolved at extraction time.

## `UniversalPreference`

Represents preferences that are common across the product domain and have known deterministic meanings.

The current universal preferences are:

```text
price
rating
popularity
```

Examples:

```text
cheap
    → price / prefer_low

highly rated
    → rating / prefer_high

popular
    → popularity / prefer_high
```

These are handled by deterministic Python rather than asking the LLM to resolve them.

This prevents accidental mappings such as:

```text
rating → camera
```

## `RankingPreferences`

This is the complete preference representation before semantic resolution.

It contains:

```text
price
rating
popularity
attributes
semantic_preferences
```

This allows universal, concrete, and semantic preferences to coexist.

## `ResolvedAttributePreference`

Represents an attribute after resolution.

For example:

```text
source_attribute:
    gaming suitability

attribute:
    processor
```

The original concept is preserved in `source_attribute`, while `attribute` contains the actual catalog attribute used by the ranking system.

Other information is preserved:

```text
direction
importance
value
reason
```

## `ResolvedRankingPreferences`

This is the final preference representation consumed by ranking.

Semantic preferences have been resolved into actual catalog attributes, while universal preferences remain:

```text
price
rating
popularity
```

---

# 31. Universal Preference Extraction

Price, rating, and popularity are intentionally extracted using deterministic Python.

The helper:

```text
extract_universal_preferences()
```

recognizes common natural-language expressions.

Examples:

```text
cheap
affordable
budget
```

become:

```text
price = prefer_low
```

Expressions such as:

```text
highly rated
best rated
top rated
```

become:

```text
rating = prefer_high
```

Expressions such as:

```text
popular
best selling
```

become:

```text
popularity = prefer_high
```

This design avoids unnecessary LLM reasoning for concepts whose semantics are already known.

It also creates a clear boundary:

```text
Universal concepts
    ↓
deterministic Python

Open-ended language
    ↓
LLM
```

---

# 32. LLM Preference Extraction

The LLM is used for preferences that require natural-language understanding.

The extractor uses a dedicated schema:

```text
LLMRankingPreferences
```

rather than exposing the full `RankingPreferences` schema.

The LLM therefore extracts:

```text
attributes
semantic_preferences
```

but does not extract:

```text
price
rating
popularity
```

This prevents the LLM from confusing universal preferences with product attributes.

For example:

```text
"I want an affordable phone with a great camera and long battery life."
```

produces:

```text
price:
    prefer_low

attributes:
    camera / prefer_high
    battery / prefer_high

semantic_preferences:
    none
```

The extractor also distinguishes concrete attributes from semantic use cases.

For example:

```text
"great camera"
```

means:

```text
camera
```

while:

```text
"great for gaming"
```

means:

```text
gaming suitability
```

The extractor does **not** resolve:

```text
gaming suitability → processor
```

That happens in the next stage.

---

# 33. Concrete vs Semantic Preferences

This distinction is one of the important design decisions in the recommendation system.

## Concrete preference

The user directly describes a product characteristic:

```text
lightweight
lots of RAM
large storage
great camera
long battery life
high refresh rate
```

These become `AttributePreference` objects.

For example:

```text
"lightweight"
    → weight / prefer_low
```

## Semantic preference

The user describes what the product should be good for:

```text
great for gaming
good for photography
good for programming
great for travel
```

These become `SemanticPreference` objects.

For example:

```text
"great for gaming"
    → gaming suitability / prefer_high
```

The distinction prevents the extractor from inventing attributes such as:

```text
gaming
```

when `gaming` is actually a use case.

---

# 34. Preference Resolution

After extraction, some preferences may not directly correspond to the catalog schema.

The resolver performs this translation.

The resolution process is:

```text
Extracted preference
        ↓
Is it already an exact catalog attribute?
        │
        ├── YES → resolve in Python
        │
        └── NO
             ↓
          Gemma
             ↓
      best catalog attribute
```

This is deliberately more efficient than sending every preference to the LLM.

## Exact matching

If the catalog contains:

```text
camera
battery
weight
storage
ram
```

then:

```text
camera → camera
battery → battery
```

can be resolved deterministically.

The system records:

```text
reason = "Exact catalog attribute match"
```

## LLM semantic resolution

If the preference is:

```text
gaming suitability
```

Gemma receives the available catalog attributes and their meanings.

For example:

```text
processor = processing performance
ram = memory and multitasking
battery = battery life
camera = photography capability
storage = internal storage
weight = physical weight and portability
```

Gemma can then resolve:

```text
gaming suitability
    → processor
```

The resolver preserves the original source:

```text
source_attribute = "gaming suitability"
```

while the ranking system uses:

```text
attribute = "processor"
```

---

# 35. Why the Resolver Uses Attribute Meanings

A list such as:

```text
processor
ram
battery
camera
storage
weight
```

is not sufficient for reliable semantic resolution.

The resolver therefore supplies descriptions of what each catalog attribute represents.

Conceptually:

```text
processor
    = processing performance

camera
    = photo and video capability

battery
    = battery life

weight
    = physical weight and portability
```

This allows Gemma to reason about meaning instead of relying on simple word similarity.

For example:

```text
gaming suitability
```

should map to:

```text
processor
```

rather than:

```text
camera
```

because processor represents computational performance while camera represents imaging capability.

The resolver is therefore responsible for:

```text
natural-language concept
        ↓
catalog schema concept
```

not for ranking the actual products.

---

# 36. `ranking.py` — Deterministic Scoring Engine

`ranking.py` is intentionally separate from the LLM components.

Its responsibility is:

> **How good is each candidate according to the resolved preferences?**

It does not:

- call an LLM
- perform RAG
- search PostgreSQL
- classify intent
- interpret natural language

It receives structured preferences and products and produces:

```text
ranked products
score breakdowns
attribute scores
```

This makes the ranking algorithm deterministic and easy to test.

---

# 37. Attribute Definitions

`ranking.py` defines how different catalog attributes should be scored.

Attributes can have different types.

Examples include:

```text
Numeric:
    ram
    storage
    weight
    battery
    camera
    refresh_rate
    screen_size

Categorical:
    panel_type
    processor
    brand
    color
    category

Ordinal:
    resolution
```

The exact definitions determine which scoring strategy is applied.

The important architectural principle is that the ranking engine understands **how to score an attribute**, while the resolver determines **which catalog attribute represents the user's preference**.

---

# 38. Numeric Attribute Scoring

For numeric attributes, the ranking system normalizes candidate values across the current candidate set.

Conceptually:

```text
minimum value ─────────────── maximum value
       0                           1
```

For a `prefer_high` preference:

```text
higher value
    →
higher score
```

For a `prefer_low` preference:

```text
lower value
    →
higher score
```

This allows attributes with different units to participate in a common scoring system.

If all candidates have the same numeric value, the implementation uses a neutral score rather than dividing by zero.

Missing attributes are skipped.

---

# 39. Categorical Attribute Scoring

Categorical attributes do not have an inherent numerical ordering.

For exact-value matching, the ranking system can use:

```text
match     → 1
no match  → 0
```

This is appropriate for preferences such as:

```text
panel_type
color
brand
```

where the user specifies a concrete desired value.

Categorical scoring should not pretend that arbitrary categories have a numerical ordering.

---

# 40. Ordinal Attribute Scoring

Some attributes have an inherent ordering.

For example:

```text
resolution
```

can be represented as an ordered set.

The ranking engine can therefore assign scores according to the relative position of each value.

This differs from categorical scoring because:

```text
higher ordinal value
```

has meaningful preference information.

---

# 41. Preference Importance

Not every preference expressed by a user is equally important.

The ranking system therefore uses:

```text
low
medium
high
```

importance levels.

The current preference weights are:

```text
low      → 0.10
medium   → 0.20
high     → 0.40
```

These weights determine how strongly a preference contributes to the final recommendation score.

For example:

```text
price / high importance
camera / medium importance
battery / medium importance
```

means price has a stronger influence than either camera or battery.

This provides a simple mechanism for translating natural-language emphasis into ranking behavior.

---

# 42. Universal Ranking Factors

Universal preferences are scored directly by the deterministic ranking engine.

The current universal factors are:

```text
price
rating
popularity
```

Examples:

```text
price / prefer_low
```

means cheaper candidates receive higher scores.

```text
rating / prefer_high
```

means highly rated candidates receive higher scores.

```text
popularity / prefer_high
```

means more popular candidates receive higher scores.

These factors use the same general preference-weighting concept as attribute preferences.

---

# 43. Final Recommendation Score

Each candidate can receive multiple component scores.

Conceptually:

```text
final score
    =
weighted price score
    +
weighted rating score
    +
weighted popularity score
    +
weighted attribute scores
```

Only applicable preferences contribute to a candidate.

The result is a normalized recommendation score suitable for ordering the candidates.

The ranking function returns products in descending order:

```text
highest recommendation score
        ↓
...
        ↓
lowest recommendation score
```

The implementation also retains score information for debugging and future explanation.

---

# 44. Score Breakdown

A useful property of the ranking system is that it does not only produce a final number.

It can retain information such as:

```text
recommendationScore
breakdown
attribute scores
```

Conceptually:

```text
Product A

score = 0.82

breakdown:
    price = 0.90
    rating = 0.80

attributes:
    camera = 1.00
    battery = 0.65
```

This makes the ranking process inspectable.

It is especially useful during development because it allows us to distinguish:

```text
wrong preference extraction
```

from:

```text
wrong preference resolution
```

from:

```text
wrong scoring
```

This separation was useful during testing of semantic recommendations.

---

# 45. Example: Affordable Phone With Camera and Battery Preferences

User:

```text
I want an affordable phone with a great camera and long battery life.
```

### Step 1 — Catalog retrieval

The catalog returns real candidates:

```text
iPhone 16
Samsung Galaxy S25
Google Pixel 9
OnePlus 13
Samsung Galaxy A55
```

### Step 2 — Preference extraction

Deterministic Python extracts:

```text
price = prefer_low / high importance
```

The LLM extracts:

```text
camera = prefer_high / medium importance
battery = prefer_high / medium importance
```

### Step 3 — Exact resolution

Both attributes exist in the catalog:

```text
camera → camera
battery → battery
```

No semantic LLM resolution is necessary.

### Step 4 — Ranking

The ranking engine calculates:

```text
price score
camera score
battery score
```

and combines them according to their importance.

### Step 5 — Result

The candidates are returned in recommendation order.

The important point is that the recommendation system ranks **real retrieved products** rather than generating hypothetical recommendations.

---

# 46. Example: Phone Great for Gaming

User:

```text
I want a phone that's great for gaming.
```

### Preference extraction

The LLM correctly identifies:

```text
semantic_preferences:
    gaming suitability / prefer_high
```

It does not incorrectly create:

```text
gaming
```

as a product attribute.

### Resolution

The catalog contains:

```text
processor
ram
battery
camera
storage
weight
...
```

Gemma receives the meanings of these attributes and resolves:

```text
gaming suitability
    → processor
```

The final resolved preference is:

```text
source_attribute = gaming suitability
attribute = processor
direction = prefer_high
```

### Ranking

The deterministic ranking engine then evaluates the resolved `processor` preference.

The important architectural point is:

```text
LLM:
    "gaming suitability means processor"

Ranking:
    "given processor, how do candidates score?"
```

These are separate responsibilities.

---

# 47. Current Recommendation Architecture

The complete recommendation subsystem can be represented as:

```text
                    USER REQUEST
                         │
                         ▼
                ┌─────────────────┐
                │ Product Search  │
                └────────┬────────┘
                         │
                         ▼
                  Candidate Products
                         │
                         ▼
             ┌───────────────────────┐
             │ Preference Extraction │
             └───────────┬───────────┘
                         │
             ┌───────────┴────────────┐
             │                        │
             ▼                        ▼
     Universal preferences     LLM preferences
       Python                    │
             │             ┌──────┴───────┐
             │             │              │
             │             ▼              ▼
             │        Concrete       Semantic
             │        attributes     preferences
             │             │              │
             │             ▼              ▼
             │        Exact match       Gemma
             │             │              │
             └─────────────┴──────┬───────┘
                                  │
                                  ▼
                       Resolved Preferences
                                  │
                                  ▼
                         ┌────────────────┐
                         │   ranking.py   │
                         │                │
                         │ deterministic  │
                         │    scoring     │
                         └───────┬────────┘
                                 │
                                 ▼
                         Ranked Products
                                 │
                                 ▼
                          Answer Generation
```

---

# 48. Why This Design Is Useful for the Project

The recommendation subsystem demonstrates several important engineering patterns.

### Separation of concerns

```text
Catalog
    → retrieves products

Preference extraction
    → understands the request

Preference resolution
    → maps language to catalog schema

Ranking
    → performs deterministic scoring

Answer generation
    → explains the result
```

### LLM where it provides value

The LLM is used for:

```text
natural-language understanding
semantic interpretation
```

rather than for simple deterministic calculations.

### Deterministic ranking

The ranking algorithm is currently transparent and reproducible.

Given the same:

```text
candidates
+
resolved preferences
```

it produces the same ranking.

This makes it suitable as a baseline for experimentation.

### Easy future ML replacement

The ranking boundary is intentionally clean:

```text
Resolved preferences
        +
Candidate products
        ↓
     rank_products()
        ↓
Ranked products
```

The deterministic `rank_products()` implementation can therefore later be replaced or supplemented by an ML ranking model.

---

# 49. Future ML Ranking Phase

The current deterministic ranking implementation is a baseline rather than the final recommendation model.

A natural next phase is to experiment with machine-learning ranking.

The architecture can evolve from:

```text
resolved preferences
        ↓
deterministic scoring
        ↓
ranked products
```

to:

```text
resolved preferences
        ↓
feature construction
        ↓
ML ranking model
        ↓
ranked products
```

The existing system provides useful inputs for that experiment:

```text
user preferences
candidate products
attribute values
price
rating
popularity
semantic resolution
```

These can become ranking features.

Possible future experiments include:

```text
pointwise ranking
pairwise ranking
learning-to-rank
gradient-boosted ranking models
neural ranking models
```

The deterministic ranking system therefore serves as:

1. A working recommendation baseline.
2. A debugging/reference implementation.
3. A source of candidate ranking features.
4. A clean boundary for future ML experiments.

The goal is not to replace the existing architecture immediately, but to make the ranking component replaceable.

---

# 50. Recommendation File Responsibilities

The recommendation subsystem can be understood as two primary files.

```text
recommendation.py
        │
        └── preference representation
            and preference-resolution structures

ranking.py
        │
        └── deterministic scoring
            and candidate ranking
```

## `recommendation.py`

Responsible for:

```text
PreferenceDirection
PreferenceImportance
AttributePreference
SemanticPreference
UniversalPreference
RankingPreferences
ResolvedAttributePreference
ResolvedRankingPreferences
```

It defines the language-independent data structures used throughout recommendation processing.

## `ranking.py`

Responsible for:

```text
attribute definitions
preference weights
numeric scoring
categorical scoring
ordinal scoring
universal scoring
candidate scoring
final ranking
```

It should remain deterministic and independent of the LLM.

---

# 51. Recommendation Architectural Boundary

The most important boundary is:

```text
             AI / LANGUAGE LAYER
                    │
                    │ resolved preferences
                    ▼
             ┌───────────────┐
             │   RANKING     │
             │               │
             │ deterministic │
             └───────┬───────┘
                     │
                     ▼
               ranked products
```

The language layer answers:

```text
"What does the user mean?"
```

The ranking layer answers:

```text
"How well does each candidate satisfy that meaning?"
```

This separation is what makes the recommendation subsystem easy to test and eventually replace with an ML ranking model.

---

# 52. Current Phase Status — Recommendation

The recommendation pipeline currently supports:

```text
✓ Candidate product retrieval
✓ Universal preference extraction
✓ Concrete attribute extraction
✓ Semantic preference extraction
✓ Exact catalog attribute resolution
✓ LLM semantic attribute resolution
✓ Preference merging
✓ Deterministic numeric scoring
✓ Deterministic categorical scoring
✓ Ordinal scoring
✓ Price/rating/popularity ranking
✓ Preference importance weighting
✓ Ranked candidates
✓ Score breakdowns
```

A tested semantic example is:

```text
"I want a phone that's great for gaming."
```

which now follows:

```text
gaming suitability
        ↓
processor
        ↓
deterministic ranking
```

The system intentionally stops at this level before introducing ML ranking.

---

# 53. Unified AI Architecture

The complete project now contains four major AI capabilities:

```text
                    User Request
                         │
                         ▼
                  Intent Classifier
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
    Product Search  Product Question  General Chat
          │              │
          ▼              ▼
      Catalog          Product Lookup
          │              │
          │              ▼
          │             RAG
          │              │
          └──────┬───────┘
                 │
                 ▼
          Recommendation /
             Ranking
                 │
                 ▼
          Ranked Products
                 │
                 ▼
          Answer Generation
                 │
                 ▼
              Streaming
                 │
                 ▼
              Next.js
```

The recommendation layer is therefore an extension of the existing architecture rather than a replacement for it.

The resulting system demonstrates:

```text
Full-stack development
        +
LLM application architecture
        +
LangGraph orchestration
        +
RAG
        +
catalog grounding
        +
semantic preference understanding
        +
deterministic recommendation
        +
future ML ranking experimentation
```

The central principle remains:

> **Use the LLM to understand language and semantics, use the catalog/database as the source of truth, and use a dedicated ranking system to decide which real products best match the user's preferences.**

---

# 54. Final Architecture Summary

The project now has a clear progression:

```text
User language
    ↓
Intent understanding
    ↓
Catalog retrieval / RAG
    ↓
Candidate products
    ↓
Preference understanding
    ↓
Preference resolution
    ↓
Deterministic ranking
    ↓
Ranked recommendations
    ↓
Answer generation
    ↓
Streaming UI
```

The deterministic ranking layer is deliberately treated as a baseline.

The next major experimentation stage can replace:

```text
deterministic ranking
```

with:

```text
ML ranking
```

while keeping the rest of the architecture largely intact.

This provides a clean progression for the project:

```text
Rule-based / deterministic baseline
                ↓
        feature engineering
                ↓
          ML ranking
                ↓
        model evaluation
                ↓
       recommendation system
```

This makes recommendation and ranking a natural machine-learning extension of the existing AI shopping assistant rather than an isolated feature.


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
