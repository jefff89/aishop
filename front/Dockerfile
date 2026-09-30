# Next.js front end. Server-side rendering and the Server Actions that hold the
# auth cookie live here, so this container talks to the API by service name.
#
# Built from the REPOSITORY ROOT because the app consumes the `@shared/contract`
# workspace package:
#   docker build -f front/Dockerfile \
#     --build-arg NEXT_PUBLIC_API_URL=http://localhost:3002 \
#     --build-arg JWT_SECRET=... -t shop-front .
# (docker-compose.yml does this for you.)
FROM node:22-bookworm-slim

# npm_config_manage_package_manager_versions=false keeps pnpm from switching to
# the version in front/package.json's `packageManager` field.
ENV npm_config_manage_package_manager_versions=false \
    NEXT_TELEMETRY_DISABLED=1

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

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY shared/package.json shared/
COPY back/package.json back/
COPY front/package.json front/
# Cache mount for the content-addressable store: packages downloaded by a failed
# or earlier attempt are reused, so a flaky network only re-fetches the misses.
# (Same cache id in front/Dockerfile — the workspace installs the same 1129 pkgs.)
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

COPY shared ./shared
COPY front ./front

# Two values must be present while `next build` runs:
#   NEXT_PUBLIC_API_URL — inlined into the browser bundle (the browser talks to
#     the API directly, so this must be the host-published URL).
#   JWT_SECRET — the root proxy/middleware (front/proxy.ts -> lib/auth/verify-token.ts)
#     reads it at build time, and it throws at import when unset.
# Changing JWT_SECRET therefore requires rebuilding this image.
ARG NEXT_PUBLIC_API_URL=http://localhost:3002
ARG JWT_SECRET=d8d56509eb6d11cd
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    JWT_SECRET=$JWT_SECRET

RUN pnpm --filter @shared/contract build \
    && pnpm --filter front build

WORKDIR /app/front

EXPOSE 3001

# -H 0.0.0.0 so the published port is reachable from the host.
CMD ["node_modules/.bin/next", "start", "-p", "3001", "-H", "0.0.0.0"]
