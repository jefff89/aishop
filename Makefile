.PHONY: dev install install-back install-front back front build build-back build-front test test-back test-front lint clean

# Run both workspaces in parallel. Ctrl-C kills both.
dev:
	@echo ">> back :3002  |  front :3001"
	@trap 'kill 0' INT TERM; \
	  (cd back && pnpm start:dev --port 3002) & \
	  (cd front && pnpm dev --port 3001) & \
	  wait

install: install-back install-front

install-back:
	cd back && pnpm install

install-front:
	cd front && pnpm install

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