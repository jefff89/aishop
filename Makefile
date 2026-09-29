.PHONY: dev install install-ai install-back install-front ai back front build build-back build-front test test-back test-front lint clean

# Run the AI, API and web services in parallel. Ctrl-C kills all three.
# The AI service is what /ai/chat on the Nest API proxies to (see
# back/src/ai/ai.service.ts), so it belongs in the same dev loop.
dev:
	@echo ">> ai :8000  |  back :3002  |  front :3001"
	@trap 'kill 0' INT TERM; \
	  (cd ai && uv run uvicorn app.main:app --reload --port 8000) & \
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
	cd ai && uv run uvicorn app.main:app --reload --port 8000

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
	cd front && pnpm test

lint:
	cd back && pnpm lint
	cd front && pnpm check