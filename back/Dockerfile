# NestJS API (TypeORM + Postgres) — the only service that talks to the database.
#
# Built from the REPOSITORY ROOT because the API consumes the `@shared/contract`
# workspace package (built from ./shared before ./back compiles):
#   docker build -f back/Dockerfile -t shop-back .
# (docker-compose.yml does this for you.)
# Trusted CA certificates for the slim image
FROM python:3.12-slim AS ca-certificates
FROM node:22-bookworm-slim

COPY --from=ca-certificates \
    /etc/ssl/certs/ca-certificates.crt \
    /etc/ssl/certs/ca-certificates.crt

# npm_config_manage_package_manager_versions=false keeps pnpm from switching to
# the version pinned in front/package.json, which is not the one installed here.
ENV npm_config_manage_package_manager_versions=false

RUN npm install -g pnpm@11.22.0

# pnpm settings for slow/lossy links: the default 60 s fetch timeout and few
# retries abort the install when the registry is congested (observed: metadata
# requests taking 40+ s and tarballs ETIMEDOUT after ~250 s). Written to .npmrc
# because these keys are not reliably honoured from npm_config_* env vars.
RUN printf '%s\n' \
        'fetch-timeout=600000' \
        'fetch-retries=10' \
        'fetch-retry-mintimeout=20000' \
        'fetch-retry-maxtimeout=120000' \
        'network-concurrency=16' \
        > /root/.npmrc

# sqlite3 (back dependency, allowBuilds: sqlite3 in pnpm-workspace.yaml) installs
# through node-pre-gyp, which falls back to node-gyp — needs python3/make/g++ if
# no prebuilt binary matches this platform/node version.
RUN sed -i \
        's|http://deb.debian.org/debian-security|https://repo.abrha.net/debian-security|' \
        /etc/apt/sources.list.d/debian.sources \
    && sed -i \
        's|http://deb.debian.org/debian|https://repo.abrha.net/debian|' \
        /etc/apt/sources.list.d/debian.sources \
    && apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Workspace manifests first: the (slow) install layer is only rebuilt when a
# dependency changes, not when source code does.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY shared/package.json shared/
COPY back/package.json back/
COPY front/package.json front/
# Cache mount for the content-addressable store: packages downloaded by a failed
# or earlier attempt are reused, so a flaky network only re-fetches the misses.
# (Same cache id in back/Dockerfile — the workspace installs the same 1129 pkgs.)
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# `@shared/contract` resolves through node_modules to shared/dist, so it must be
# compiled (tsc) before the API, and it is imported at runtime as well.
COPY shared ./shared
COPY back ./back
RUN pnpm --filter @shared/contract build \
    && pnpm --filter shop-back build

WORKDIR /app/back

# Only now switch to production mode (must not be set during `pnpm install`
# above, or devDependencies would be skipped and `nest build` would not exist).
ENV NODE_ENV=production

# 3002 is the port front/.env, CORS_ORIGIN and NEXT_PUBLIC_API_URL all expect.
EXPOSE 3002

# nest build -> dist/main.js (see back/nest-cli.json).
CMD ["node", "dist/main.js"]
