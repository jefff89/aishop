# from langchain_ollama import OllamaEmbeddings
from langchain_openai import OpenAIEmbeddings
from dotenv import load_dotenv
import os

# # for openRouter
load_dotenv()

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")

if not OPENROUTER_API_KEY or not OPENROUTER_API_KEY.startswith("sk-or-"):
    raise ValueError("Invalid OPENROUTER_API_KEY")

# OpenRouter embeddings
embeddings = OpenAIEmbeddings(
    # model="nvidia/nemotron-3.5-embed-1b:free",
     model="nvidia/nemotron-3.5-embed-8b:free",
    base_url=OPENROUTER_BASE_URL,
    api_key=OPENROUTER_API_KEY,
    check_embedding_ctx_length=False,
    # encoding_format="float"
)
# --------------------------------------------------------------------------


# embeddings = OllamaEmbeddings(
#     model="nomic-embed-text"
# )