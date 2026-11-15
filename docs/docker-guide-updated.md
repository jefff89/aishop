# Running the shop with Docker

The whole application runs in containers on a machine with **only
Docker** installed --- no Node, pnpm, Python, uv or local Postgres
installation is needed.

Text generation and text embeddings use the **OpenRouter API**. Visual
product search uses **OpenCLIP locally** inside the AI container.

  -----------------------------------------------------------------------
  Service           What it is        In-network        Published port
                                      address           (host)
  ----------------- ----------------- ----------------- -----------------
  `front`           Next.js 16 web    `front:3001`      `${FRONT_PORT}` →
                    app (SSR + Server                   **3001**
                    Actions)                            

  `back`            NestJS 11 API     `back:3002`       `${BACK_PORT}` →
                    (TypeORM +                          **3002**
                    Postgres)                           

  `ai`              FastAPI AI        `ai:8000`         `${AI_PORT}` →
                    service (chat                       **8000**
                    streaming, text                     
                    RAG, visual                         
                    search)                             

  `postgres`        PostgreSQL 18     `postgres:5432`   internal only
                    (the only DB                        
                    client is `back`)                   
  -----------------------------------------------------------------------

Two one-shot helpers live behind the `seed` profile and are run by hand:

-   `seed` --- loads the catalog data.
-   `ai-ingest` --- builds or rebuilds the text RAG vector index using
    OpenRouter embeddings.

## Prerequisites

-   Docker Engine 20.10+ (or Docker Desktop) **with the Compose v2
    plugin** --- check with `docker compose version`. On Debian/Ubuntu,
    install it with `sudo apt-get install docker-compose-plugin`.

-   An OpenRouter API key with access to the configured text-generation
    and embedding models.

-   Sufficient free disk space in the Docker root filesystem for the
    application images, seeded database, Chroma indexes and downloaded
    OpenCLIP model files. Check available space with:

    ``` bash
    df -h "$(docker info -f '{{.DockerRootDir}}')"
    ```

    A full root partition can fail an image build or prevent model files
    and persistent data from being written.

## Quick start

1.  Clone the repository and enter the project directory:

    ``` bash
    git clone <repo> && cd next-nest-shop
    ```

2.  Create a root `.env` file alongside `docker-compose.yml` and add
    your OpenRouter key:

    ``` dotenv
    OPENROUTER_API_KEY=sk-or-your-full-key
    ```

    The root `.env` is read by Docker Compose and passes the key to both
    `ai` and `ai-ingest`. Do not commit this file or share the key. You
    can keep a separate `ai/.env` for running FastAPI directly outside
    Docker.

3.  Build and start the application:

    ``` bash
    docker compose up -d --build
    ```

    Or use the Makefile targets:

    ``` bash
    make docker-build
    make docker-up
    ```

4.  Load the catalog and build the text RAG index:

    ``` bash
    make docker-seed
    ```

    This runs the catalog seed helper and then `ai-ingest`. The text
    index uses the configured OpenRouter embedding model. Run this again
    whenever you need to rebuild the catalog's text knowledge index.

5.  Open <http://localhost:3001>.

The OpenCLIP model used by visual search is downloaded automatically
when visual search first loads it. The model files are cached in the
persistent `model-cache` volume, so they do not need to be downloaded on
every container restart.

Tear down the containers with:

``` bash
docker compose down
```

To also delete persistent database, Chroma and model-cache data, use:

``` bash
make docker-clean
```

**Warning:** `make docker-clean` runs `docker compose down -v`. It
permanently deletes the Compose volumes, including the PostgreSQL
database, both Chroma collections and the cached model files.

## Verify it works

Check that the containers are running:

``` bash
docker compose ps
```

Then check the main services:

``` bash
curl -s localhost:3002/products/categories
curl -s localhost:8000/health
curl -s -o /dev/null -w '%{http_code}\n' localhost:3001
```

Expected results include the seeded product categories, an AI health
response similar to `{"status":"ok","service":"ai"}`, and HTTP `200`
from the frontend.

The chat path is:

``` text
front → back:3002 /ai/chat → ai:8000 /chat/stream → OpenRouter
```

Because `back` proxies the stream unchanged, you can inspect the raw
events without a browser. For example:

``` bash
curl -N -X POST localhost:3002/ai/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"hello"}]}'
```

Inspect AI service logs with:

``` bash
docker compose logs -f ai
```

## Ports

Everything is overridable from the shell or the root `.env` file (see
`.env.example`); Compose interpolates the values.

For example:

``` bash
FRONT_PORT=8080 BACK_PORT=8081 \
NEXT_PUBLIC_API_URL=http://localhost:8081 PUBLIC_URL=http://localhost:8080 \
docker compose up -d --build
```

If you change `FRONT_PORT` or `BACK_PORT`, also change `PUBLIC_URL` (the
origin checked by CORS and CSRF) and `NEXT_PUBLIC_API_URL` (the API URL
baked into the browser bundle) to match, then rebuild the frontend.
`NEXT_PUBLIC_API_URL` is a build argument.

## Configuration reference

The defaults are the local-development values, so a bare
`docker compose up` uses the same service ports and internal service
addresses as `make dev`.

  ---------------------------------------------------------------------------------------------------
  Variable                Default                   Used by           Notes
  ----------------------- ------------------------- ----------------- -------------------------------
  `OPENROUTER_API_KEY`    no default                `ai`, `ai-ingest` Required for online text
                                                                      generation and text embeddings.
                                                                      Set it in the root `.env`.

  `PUBLIC_URL`            `http://localhost:3001`   `back`, `front`   Browser origin: CORS allowlist
                                                                      (back) and Server Action CSRF
                                                                      allowlist (front).

  `NEXT_PUBLIC_API_URL`   `http://localhost:3002`   `front`           API URL inlined into the JS
                                                    (**build**)       bundle. Changing it requires
                                                                      `docker compose build front`.

  `JWT_SECRET`            `d8d56509eb6d11cd`        `back`, `front`   Sign/verify + CSRF. Read by the
                                                                      frontend at build time
                                                                      (`front/proxy.ts`), so changing
                                                                      it requires a frontend rebuild.
                                                                      Use a strong, private value
                                                                      outside local development.

  `JWT_EXPIRATION`        `10h`                     `back`            JWT lifetime.

  `COOKIE_SECURE`         `false`                   `back`, `front`   Keep `false` for plain HTTP;
                                                                      use `true` behind HTTPS.

  `FRONT_PORT` /          `3001` / `3002` / `8000`  host              Published host ports.
  `BACK_PORT` / `AI_PORT`                                             

  `DB_USER` / `DB_PASS` / `jeff` / `1234` /         `postgres`,       Must match between `postgres`
  `DB_NAME`               `next_nest_shop_db`       `back`, `seed`    and `back`. Change the
                                                                      development defaults before
                                                                      deploying anywhere shared or
                                                                      public.

  `RANKING_STRATEGY`      `deterministic`           `ai`              Can also be set to `ml`.
  ---------------------------------------------------------------------------------------------------

Internal-only addresses that do not need changing (they are Compose
service names):

-   `DB_HOST=postgres`
-   `AI_SERVICE_URL=http://ai:8000`
-   `NESTJS_API_URL=http://back:3002`
-   `API_URL=http://back:3002`

These replace the `localhost` URLs used by the development setup:

-   `back/src/ai/ai.service.ts` uses `AI_SERVICE_URL`.
-   `ai/app/services/product_*.py` uses `NESTJS_API_URL`.
-   The frontend uses `PUBLIC_URL` for its origin and CSRF
    configuration.
-   `back/src/main.ts` derives `CORS_ORIGIN` from `PUBLIC_URL` in
    Compose.

## What requires a rebuild?

  -----------------------------------------------------------------------
  Change                              Action
  ----------------------------------- -----------------------------------
  Backend or shared backend source    `docker compose build back` (the
                                      `seed` image shares this build)

  Frontend or shared frontend source  `docker compose build front`

  AI source, prompts or Python        `docker compose build ai`
  dependencies                        

  Any `package.json`,                 Rebuild the affected service or
  `pnpm-lock.yaml` or `uv.lock`       services

  `NEXT_PUBLIC_API_URL` or            Rebuild **front** (build arguments)
  `JWT_SECRET`                        

  Runtime environment variables, such `docker compose up -d`
  as `OPENROUTER_API_KEY`             

  `docker-compose.yml` itself         `docker compose up -d`
  -----------------------------------------------------------------------

After changing a runtime environment variable in `.env`, recreate the
affected containers so they receive the new value:

``` bash
docker compose up -d
```

If you change Python dependencies or AI source code, rebuild the AI
image:

``` bash
docker compose build ai
docker compose up -d ai
```

The `ai-ingest` helper uses the same AI image. Rebuild it before running
`make docker-seed` if its dependencies or ingestion code changed.

## HTTPS, JWT and cookies

The stack serves plain HTTP on localhost, so:

-   `COOKIE_SECURE=false` --- otherwise the browser drops the
    authentication cookie over HTTP. The frontend honours the same
    `COOKIE_SECURE` environment variable as the backend
    (`front/components/auth/cookieSet.ts`).
-   `JWT_SECRET` must be identical in `back` and `front`: the frontend
    verifies the token in `front/proxy.ts` and signs the double-submit
    CSRF token at runtime. The defaults in `docker-compose.yml` match
    the development defaults, but use a strong secret for any shared or
    public deployment.

To put the application behind HTTPS (for example, on a LAN or the
internet), terminate TLS in a reverse proxy in front of `front` (and
publish `BACK_PORT` if the browser should call the API directly). Then
set values such as:

``` dotenv
COOKIE_SECURE=true
PUBLIC_URL=https://shop.example.com
NEXT_PUBLIC_API_URL=https://api.shop.example.com
```

Rebuild the frontend after changing `NEXT_PUBLIC_API_URL` or
`JWT_SECRET`.

## AI models and visual search

The AI service uses two different model paths:

-   **Text generation and text embeddings:** accessed through OpenRouter
    using `OPENROUTER_API_KEY`. The `ai` service needs this key at
    runtime. The `ai-ingest` helper also needs it when creating or
    rebuilding the text RAG index.
-   **Visual product search:** uses OpenCLIP inside the AI container.
    Its model weights are downloaded when first needed and stored in the
    `model-cache` volume. Visual image embeddings are stored in the
    `product_images` Chroma collection under the persistent `ai-data`
    volume.

The text RAG collection and visual-search collection are separate.
Rebuilding the text RAG index does not rebuild the visual-search index.

## Troubleshooting

-   **`docker: unknown command: docker compose`** --- the Compose v2
    plugin is missing. On Debian/Ubuntu, install it with
    `sudo apt-get install docker-compose-plugin`, or install Docker
    Desktop. Verify with `docker compose version`.

-   **`port is already allocated`** --- another process or Compose
    project holds port 3001, 3002 or 8000. Publish other ports using the
    variables described in [Ports](#ports). PostgreSQL port 5432 is not
    published by default.

-   **AI service fails during startup or requests fail with an
    OpenRouter authentication error** --- check that the root `.env`
    contains the complete `OPENROUTER_API_KEY`, with no placeholder or
    accidental truncation. Confirm that both `ai` and `ai-ingest`
    receive it from `docker-compose.yml`, then recreate the AI
    container:

    ``` bash
    docker compose up -d ai
    docker compose logs -f ai
    ```

-   **Chat or text RAG requests fail because the provider is
    unavailable** --- check the AI logs and verify your OpenRouter
    account, API key, model availability and network access from the
    container. The AI service depends on the online provider for text
    generation and embeddings.

-   **Empty or irrelevant text RAG results** --- check that the catalog
    is seeded and that the text index has been built:

    ``` bash
    make docker-seed
    docker compose logs ai-ingest
    ```

    If you changed the embedding model or embedding implementation,
    rebuild the text RAG index with `make docker-seed` so stored
    document vectors use the configured embedding model.

-   **Visual search fails on its first request** --- the first request
    may need to download OpenCLIP weights. Check the `ai` logs and
    confirm the `model-cache` volume is mounted and has enough disk
    space.

-   **Visual search returns no matching products** --- confirm that
    product images have been indexed and that the products are active
    and have usable primary image URLs. The visual index is separate
    from the text RAG index.

-   **The assistant answers "I don't know" or finds nothing** --- the
    LLM chooses the `/products/search` query itself, so a vague question
    can legitimately return zero candidates. `docker compose logs ai`
    prints `=== PRODUCT SEARCH PARAMS ===` (what it asked for) before
    `Retrieved N products`. You can rule out the API side with:

    ``` bash
    curl 'localhost:3002/products/search?maxPrice=100'
    ```

    This may be prompt or model behaviour rather than a container
    problem.

-   **Redirect loop or CSRF 403 on the frontend** --- `PUBLIC_URL` does
    not match the origin in the address bar (for example, if you changed
    `FRONT_PORT`).

-   **The page renders but its API calls fail** --- check for
    `ERR_CONNECTION_REFUSED` in the browser console or a wrong port in
    `NEXT_PUBLIC_API_URL`. The browser uses the URL inlined into the JS
    bundle at build time, whereas the server renders with the runtime
    `API_URL=http://back:3002`. Inspect the frontend image and rebuild
    it if necessary:

    ``` bash
    docker image inspect next-nest-shop-front \
      --format '{{range .Config.Env}}{{println .}}{{end}}' | grep NEXT_PUBLIC
    docker compose build front && docker compose up -d front
    ```

    You can also inspect the built client bundle:

    ``` bash
    docker compose exec front grep -ro 'localhost:30[0-9]*' front/.next/static | sort -u
    ```

-   **`CORS error` from the browser** --- `PUBLIC_URL` and
    `NEXT_PUBLIC_API_URL` do not match the browser origin and API port.
    Set both correctly and rebuild the frontend.

-   **401s after changing `JWT_SECRET`** --- sign out and sign in again;
    rebuild the frontend if the secret was baked into its build.

## Data and volumes

  --------------------------------------------------------------------------
  Volume                  Contents                Wipe with
  ----------------------- ----------------------- --------------------------
  `postgres-data`         Catalog, users and      `docker compose down -v`
                          orders                  

  `ai-data`               Chroma text RAG and     same
                          visual-search           
                          collections             

  `model-cache`           Downloaded OpenCLIP and same
                          Hugging Face/PyTorch    
                          model cache             
  --------------------------------------------------------------------------

`docker compose down` keeps all three volumes. `docker compose down -v`
or `make docker-clean` deletes them.

## Docker vs `make dev`

`make dev` (AI:8000 + backend:3002 + frontend:3001) runs the services
natively with hot reload and is the better loop for writing code. It
needs Node, pnpm, Python/uv and a local PostgreSQL instance.

Docker packages production builds of the frontend (`next start`) and
backend (`node dist/main.js`), plus PostgreSQL and the FastAPI AI
service. Text generation and embeddings use OpenRouter over the network;
visual search runs OpenCLIP locally in the AI container.
