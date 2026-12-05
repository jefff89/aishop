import os
from dotenv import load_dotenv

from langchain_ollama import OllamaEmbeddings

load_dotenv()

embeddings = OllamaEmbeddings(
    model="nomic-embed-text",
    base_url=os.getenv(
        "OLLAMA_BASE_URL",
        "http://localhost:11434",
    ),
)


# For Openrouter Api
# import os

# from dotenv import load_dotenv
# from langchain_core.embeddings import Embeddings
# from langchain_openai import OpenAIEmbeddings


# load_dotenv()

# OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
# OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")

# if not OPENROUTER_API_KEY or not OPENROUTER_API_KEY.startswith("sk-or-"):
#     raise ValueError("Invalid OPENROUTER_API_KEY")


# class OpenRouterNemotronEmbeddings(Embeddings):
#     """Nemotron embeddings with separate document and query input modes."""

#     def __init__(self):
#         self.client = OpenAIEmbeddings(
#             model="nvidia/nemotron-3.5-embed-8b:free",
#             base_url=OPENROUTER_BASE_URL,
#             api_key=OPENROUTER_API_KEY,
#             check_embedding_ctx_length=False,
#             # encoding_format="float",
#         )

#     def embed_documents(self, texts: list[str]) -> list[list[float]]:
#         return self.client.embed_documents(
#             texts,
#             extra_body={"input_type": "passage"},
#         )

#     def embed_query(self, text: str) -> list[float]:
#         return self.client.embed_query(
#             text,
#             extra_body={"input_type": "query"},
#         )


# embeddings = OpenRouterNemotronEmbeddings()
