
# FastAPI AI service (chat streaming, RAG, visual search and ranking).
#
# Built from the repository root:
#   docker build -f ai/Dockerfile -t shop-ai .
#
# # Text generation and text embeddings use Ollama running on the VPS host or they can be configured online API provider
# Visual search uses OpenCLIP locally.

FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    RANKING_STRATEGY=deterministic \
    HF_HOME=/root/.cache/huggingface \
    HUGGINGFACE_HUB_CACHE=/root/.cache/huggingface/hub \
    TORCH_HOME=/root/.cache/torch \
    OMP_NUM_THREADS=2 \
    MKL_NUM_THREADS=2 \
    OPENBLAS_NUM_THREADS=1 

# Install uv.
RUN for i in 1 2 3 4 5; do \
        pip install --no-cache-dir "uv==0.11.14" && break; \
        echo "pip install uv failed (attempt $i), retrying..."; \
        sleep $((i * 3)); \
    done \
    && command -v uv \
    && uv --version

# OpenMP runtime required by LightGBM / scikit-learn wheels.
RUN sed -i \
        's|http://deb.debian.org/debian-security|https://repo.abrha.net/debian-security|' \
        /etc/apt/sources.list.d/debian.sources \
    && sed -i \
        's|http://deb.debian.org/debian|https://repo.abrha.net/debian|' \
        /etc/apt/sources.list.d/debian.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first for better build-cache reuse.
COPY ai/pyproject.toml ai/uv.lock ./

RUN --mount=type=cache,id=uv-cache,target=/root/.cache/uv \
    uv sync --frozen

# Copy application code, prompts, models and scripts.
COPY ai/ ./

EXPOSE 8000

CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
