# FastAPI AI service (chat streaming, RAG, ranking).
#
# Built from the REPOSITORY ROOT so the build context matches the repo layout:
#   docker build -f ai/Dockerfile -t shop-ai .
# (docker-compose.yml does this for you.)
#
# The two Ollama models this service expects (gemma3 for chat + tool calling,
# nomic-embed-text for RAG embeddings) are pulled by the `ollama-pull` service —
# see docker-compose.yml — into the same Ollama instance as OLLAMA_HOST.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    # Copy instead of hardlink: the build cache and the image are different layers.
    UV_LINK_MODE=copy \
    # Never download another interpreter — this image already IS python 3.12.
    UV_PYTHON_DOWNLOADS=never \
    # ai/app/rag/vectorstore.py persists Chroma in ./data (a volume in compose).
    RANKING_STRATEGY=deterministic

# uv is the project's package manager (ai/pyproject.toml + ai/uv.lock), needed on
# PATH for `uv sync` below and for the `uv run ...` commands in compose. Pinned to
# the version used locally; retried because transient DNS failures on flaky
# networks otherwise kill the build (the final `uv --version` guards success).
RUN for i in 1 2 3 4 5; do \
        pip install --no-cache-dir "uv==0.11.14" && break; \
        echo "pip install uv failed (attempt $i), retrying..."; sleep $((i * 3)); \
    done \
    && uv --version

# libgomp1: OpenMP runtime required by the lightgbm / scikit-learn wheels.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependency layer first, so editing app code does not re-resolve the lockfile.
# The pnpm/uv-style cache mount keeps downloaded wheels across failed attempts
# and builds — the next `uv sync` resumes instead of starting over.
COPY ai/pyproject.toml ai/uv.lock ./
RUN --mount=type=cache,id=uv-cache,target=/root/.cache/uv \
    uv sync --frozen

# Application code, prompts, ranking models and the ingest/test scripts.
COPY ai/ ./

# 8000 is the port the Nest API proxies to (back/src/ai/ai.service.ts).
EXPOSE 8000

# --host 0.0.0.0 so the port is reachable from the other containers
# (uvicorn defaults to 127.0.0.1).
CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
