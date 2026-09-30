# Running the shop with Docker

The whole application runs in containers on a machine with **only Docker**
installed — no Node, pnpm, Python, uv, Postgres or Ollama needed:

| Service    | What it is                                   | In-network address | Published port (host)   |
| ---------- | -------------------------------------------- | ------------------- | ----------------------- |
| `front`    | Next.js 16 web app (SSR + Server Actions)    | `front:3001`        | `${FRONT_PORT}` → **3001** |
| `back`     | NestJS 11 API (TypeORM + Postgres)           | `back:3002`         | `${BACK_PORT}` → **3002**  |
| `ai`       | FastAPI AI service (chat streaming, RAG)     | `ai:8000`           | `${AI_PORT}` → **8000**    |
| `postgres` | PostgreSQL 18 (the only DB client is `back`) | `postgres:5432`     | internal only           |
| `ollama`   | Ollama serving `gemma3` + `nomic-embed-text` | `ollama:11434`      | internal only           |
| `ollama-pull` | one-shot that downloads the two models     | —                   | exits when done         |

Two one-shot helpers live behind the `seed` profile and are run by hand:
`seed` (catalog data) and `ai-ingest` (RAG vector index).

## Prerequisites

- Docker Engine 20.10+ (or Docker Desktop) **with the compose v2 plugin** —
  check with `docker compose version`. On Debian/Ubuntu:
  `sudo apt-get install docker-compose-plugin`.
- Roughly 6 GB of free disk **on the Docker root filesystem** for the images
  (plus ~3.6 GB the first time the Ollama models are pulled, and ~300 MB for the
  seeded database). Check it with
  `df -h "$(docker info -f '{{.DockerRootDir}}')"` — a full root partition fails
  the build with `no space left on device`. Reusing an Ollama that already runs
  on the host (below) needs neither the Ollama image nor the model downloads.

## Quick start

```bash
git clone <repo> && cd next-nest-shop

docker compose up -d --build     # or: make docker-build && make docker-up

# first run only — wait until the models are downloaded:
docker compose logs -f ollama-pull   # Ctrl-C when it exits

make docker-seed                  # 240 products + 8 categories, then the RAG index

open http://localhost:3001
```

Tear down with `docker compose down` (add `-v` / `make docker-clean` to also
delete the database, RAG index and downloaded models).

The first `up` downloads the base images; `ollama-pull` then fetches
`gemma3` (~3.3 GB) and `nomic-embed-text` (~274 MB) into the `ollama-models`
volume. Chat and RAG answer only after that finishes — the AI service itself
starts immediately.

## Verify it works

```bash
docker compose ps                                  # postgres healthy, back/ai/front Up
curl -s localhost:3002/products/categories         # 8 categories (catalog is seeded)
curl -s localhost:8000/health                      # {"status":"ok","service":"ai"}
curl -s -o /dev/null -w '%{http_code}\n' localhost:3001   # 200 (the web app)
```

The chat path is `front → back:3002 /ai/chat → ai:8000 /chat/stream → Ollama`.
Because `back` proxies the stream unchanged, the raw events are visible without
a browser — useful when the widget looks stuck:

```bash
curl -N -X POST localhost:3002/ai/chat -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"hello"}]}'
docker compose logs -f ai       # === PRODUCT SEARCH PARAMS === / === RANKING ... ===
```

## Ports

Everything is overridable from the shell or a root `.env`
(see `.env.example`); compose interpolates the values:

```bash
FRONT_PORT=8080 BACK_PORT=8081 \
NEXT_PUBLIC_API_URL=http://localhost:8081 PUBLIC_URL=http://localhost:8080 \
docker compose up -d --build
```

If you change `FRONT_PORT`/`BACK_PORT`, **also** change `PUBLIC_URL`
(origin checked by CORS + CSRF) and `NEXT_PUBLIC_API_URL` (the API URL baked
into the browser bundle) to match, and rebuild the front (`NEXT_PUBLIC_API_URL`
is a build argument).

## Configuration reference

All defaults are the local-dev values, so a bare `docker compose up` matches
what `make dev` does.

| Variable                  | Default                     | Used by            | Notes |
| ------------------------- | --------------------------- | ------------------ | ----- |
| `PUBLIC_URL`              | `http://localhost:3001`     | back, front        | Browser origin: CORS allowlist (back) and Server-Action CSRF allowlist (front). |
| `NEXT_PUBLIC_API_URL`     | `http://localhost:3002`     | front (**build**)  | API URL **inlined into the JS bundle** — changing it requires `docker compose build front`. |
| `JWT_SECRET`              | `d8d56509eb6d11cd`          | back, front        | Sign/verify + CSRF. Read by the front **at build time** (`front/proxy.ts`), so changing it requires a front rebuild. |
| `JWT_EXPIRATION`          | `10h`                       | back                | |
| `COOKIE_SECURE`           | `false`                     | back, front        | Keep `false` for plain http; `true` only behind HTTPS. |
| `FRONT_PORT` / `BACK_PORT` / `AI_PORT` | `3001` / `3002` / `8000` | host            | Published ports. |
| `DB_USER` / `DB_PASS` / `DB_NAME` | `jeff` / `1234` / `next_nest_shop_db` | postgres, back, seed | Must match between `postgres` and `back`. |
| `OLLAMA_HOST`             | `http://ollama:11434`       | ai, ai-ingest, ollama-pull | Swap for `http://host.docker.internal:11434` to reuse an Ollama already running on the host (*Reusing an Ollama…* below — `ollama-pull` is then not used). |
| `RANKING_STRATEGY`        | `deterministic`             | ai                 | or `ml`. |

Internal-only addresses that do not need changing (they are compose service
names): `DB_HOST=postgres`, `AI_SERVICE_URL=http://ai:8000`,
`NESTJS_API_URL=http://back:3002`, `API_URL=http://back:3002`.

These replace the `localhost` URLs used by the dev setup:
`back/src/ai/ai.service.ts` (→ `AI_SERVICE_URL`), `ai/app/services/product_*.py`
(→ `NESTJS_API_URL`), `front/utils/csrf.ts` (→ `PUBLIC_URL`),
`back/src/main.ts` CORS (→ `CORS_ORIGIN`, which compose derives from
`PUBLIC_URL`).

## What requires a rebuild?

| Change | Action |
| ------ | ------ |
| back / shared source | `docker compose build back` (the `seed` image shares its build) |
| front / shared source | `docker compose build front` |
| ai source, prompts, models | `docker compose build ai` |
| any `package.json` / `pnpm-lock.yaml` / `uv.lock` | rebuild the affected service(s) |
| `NEXT_PUBLIC_API_URL`, `JWT_SECRET` | rebuild **front** (build args) |
| everything else in the table above | `docker compose up -d` (runtime env) |
| `docker-compose.yml` itself | `docker compose up -d` |

## HTTPS, JWT and cookies

The stack serves plain **http** on localhost, so:

- `COOKIE_SECURE=false` — otherwise the browser drops the auth cookie over
  http. The front honours the same `COOKIE_SECURE` env as the back
  (`front/components/auth/cookieSet.ts`).
- `JWT_SECRET` must be identical in `back` and `front`: the front verifies the
  token in `front/proxy.ts` (middleware) at build/start time and signs the
  double-submit CSRF token at runtime. The defaults in `docker-compose.yml`
  equal the values in `back/.env` / `front/.env`, so dev and container tokens
  are interchangeable.

To put it behind HTTPS (e.g. on a LAN or the internet): terminate TLS in a
reverse proxy in front of `front` (and publish `BACK_PORT` if the browser
should call the API directly), then set
`COOKIE_SECURE=true PUBLIC_URL=https://shop.example.com
NEXT_PUBLIC_API_URL=https://api.shop.example.com` and rebuild.

## Reusing an Ollama that already runs on the host

Saves the ~4.5 GB image, the 3.6 GB of model downloads and the RAM/VRAM the
second Ollama would take. Before starting, check that the host instance already
has both models — `ollama list` there must show `gemma3` and
`nomic-embed-text`.

Point the whole stack at it in `.env` (compose reads that file automatically,
so the AI service and both seed helpers pick it up):

```bash
echo 'OLLAMA_HOST=http://host.docker.internal:11434' >> .env
```

Then start only the services that need no Ollama image — `ollama` and
`ollama-pull` are skipped deliberately, since their image and the models in the
volume are exactly what this mode avoids:

```bash
make docker-up-host-ollama     # = docker compose up -d postgres back ai front
make docker-seed               # catalog + RAG index, both against the host model
```

Do **not** use a plain `docker compose up -d` / `make docker-up` here: that also
starts the containerised `ollama` (image pull) and `ollama-pull` (downloads the
models into the `ollama-models` volume), defeating the point. `OLLAMA_HOST` in
`.env` says where the AI service *connects*; it does not stop those containers
from starting.

The `extra_hosts: host.docker.internal:host-gateway` entries in
`docker-compose.yml` make that hostname resolve on Linux; the host Ollama must
listen on all interfaces (it does by default: `OLLAMA_HOST=0.0.0.0`).

## GPU

Ollama uses CUDA if the container can see it. With the NVIDIA container
toolkit installed:

```bash
docker compose up -d --gpus all
```

or uncomment the `deploy.resources.reservations.devices` block of the `ollama`
service in `docker-compose.yml`. On CPU, `gemma3` still works — responses are
just slower (first token also waits for the model to load).

## Troubleshooting

- **`docker: unknown command: docker compose`** — the compose v2 plugin is
  missing: `sudo apt-get install docker-compose-plugin` (Debian/Ubuntu) or
  install Docker Desktop. Verify with `docker compose version`.
- **`port is already allocated`** — a dev stack (or another compose project)
  holds 3001/3002/8000. Publish other ports, see *Ports* above. Postgres (5432)
  and Ollama (11434) are not published by default precisely to avoid this.
- **Chat answers nothing / `connection refused` in `ai` logs** — the models are
  not there yet: `docker compose logs -f ollama-pull` until it exits, then
  `docker compose exec ollama ollama list`.
- **Empty RAG answers** — the index is missing: `make docker-seed` (requires
  the stack to be up and `nomic-embed-text` to be present).
- **The assistant answers "I don't know" / finds nothing** — the LLM chooses
  the `/products/search` query itself, so a vague question can legitimately
  return zero candidates. `docker compose logs ai` prints
  `=== PRODUCT SEARCH PARAMS ===` (what it asked for) right before
  `Retrieved N products`; the API side is easy to rule out with
  `curl 'localhost:3002/products/search?maxPrice=100'`. That is prompt/model
  behaviour, not a container problem.
- **Redirect loop or CSRF 403 on the front** — `PUBLIC_URL` does not match the
  origin in the address bar (e.g. you changed `FRONT_PORT`).
- **The page renders but its API calls fail** — `ERR_CONNECTION_REFUSED` in the
  browser console to a wrong port (e.g. `http://localhost:30012/products/...`)
  while the HTML still shows products. The browser uses the URL **inlined into
  the JS bundle at build time** (`NEXT_PUBLIC_API_URL`), whereas the server keeps
  rendering with the runtime `API_URL=http://back:3002` — so an image built from
  a typo (or an old value) looks half-working. Check what the running image
  actually carries and rebuild it:

  ```bash
  docker image inspect next-nest-shop-front \
    --format '{{range .Config.Env}}{{println .}}{{end}}' | grep NEXT_PUBLIC
  docker compose build front && docker compose up -d front
  ```

  Grep the built client chunk to see the value the browser will use:
  `docker compose exec front grep -ro 'localhost:30[0-9]*' front/.next/static | sort -u`.
- **`CORS error` from the browser** — `PUBLIC_URL`/`NEXT_PUBLIC_API_URL` do not
  match origin/port; set both and rebuild the front.
- **401s after changing `JWT_SECRET`** — sign out/in again; rebuild the front if
  the secret was baked into its build.

## Data and volumes

| Volume           | Contents                                  | Wipe with |
| ---------------- | ----------------------------------------- | --------- |
| `postgres-data`  | catalog, users, orders                    | `docker compose down -v` |
| `ai-data`        | Chroma vector store (`ai/data/chroma`)    | same |
| `ollama-models`  | the two pulled models                     | same (they are re-pulled on the next up) |

`docker compose down` keeps all three; `-v` / `make docker-clean` deletes them.

## Docker vs `make dev`

`make dev` (ai:8000 + back:3002 + front:3001) still runs the services natively
with hot reload and is the better loop for writing code — it needs Node, pnpm,
Python/uv and a local Postgres/Ollama. Docker is the "works on any machine"
packaging: production builds of the front (`next start`) and back (`node
dist/main.js`), plus self-contained Postgres and Ollama.
