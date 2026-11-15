.PHONY: dev install install-ai install-back install-front ai back front build build-back build-front test test-back test-front lint clean \
	docker-build docker-up docker-seed docker-logs docker-down docker-clean

# Run the AI, API and web services in parallel. Ctrl-C kills all three.
# The AI service is what /ai/chat on the Nest API proxies to (see
# back/src/ai/ai.service.ts), so it belongs in the same dev loop.
dev:
	@echo ">> ai :8000  |  back :3002  |  front :3001"
	@trap 'kill 0' INT TERM; \
	  (cd ai && uv run uvicorn app.main:app --reload --reload-dir app --port 8000) & \
	  (cd back && pnpm start:dev --port 3002) & \
	  (cd front && pnpm dev --port 3001) & \
	  wait

install: install-ai install-back install-front

# Creates/updates ai/.venv from ai/pyproject.toml + uv.lock.
install-ai:
	cd ai && uv sync

install-back:
	cd back && pnpm install

install-front:
	cd front && pnpm install

ai:
	cd ai && uv run uvicorn app.main:app --reload --reload-dir app --port 8000

back:
	cd back && pnpm start:dev

front:
	cd front && pnpm dev

build: build-back build-front

build-back:
	cd back && pnpm build

build-front:
	cd front && pnpm build

test: test-back test-front

test-back:
	cd back && pnpm test

test-front:
	@echo ">> front: no test script defined yet — skipping"

lint:
	cd back && pnpm lint
	cd front && pnpm lint

# ---------------------------------------------------------------------------
# Docker: the whole stack in containers (see docs/docker.md).
# Requires only Docker with the compose v2 plugin — no Node/pnpm/Python/uv/
# Postgres on the host.
# ---------------------------------------------------------------------------

docker-build:
	docker compose build

# Starts postgres, ai, back and front.
docker-up:
	docker compose up -d

# Seeds the catalog and builds the RAG index. Run once after docker-up (and
# again after `docker compose down -v`), with the stack up.
docker-seed:
	docker compose --profile seed run --rm seed
	docker compose --profile seed run --rm ai-ingest

docker-logs:
	docker compose logs -f

docker-down:
	docker compose down

# Stop and DELETE volumes: postgres data, Chroma indexes and model cache.
docker-clean:
	docker compose down -v