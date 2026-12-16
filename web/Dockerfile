# syntax=docker/dockerfile:1

# Stages of the container dependencies standard: deps, dev, build, runtime.
# Built from the repository root (the workspace lockfile lives there):
#   docker build --file web/Dockerfile --build-arg NODE_VERSION=$(cat .nvmrc) .
# web/Dockerfile.dockerignore keeps the other components out of the context.
# NODE_VERSION comes from .nvmrc; the digest pins the image of that version, so
# a new Node major means a new digest. Bump digests on purpose (Renovate).
ARG NODE_VERSION

FROM node:${NODE_VERSION}-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS deps
ENV TZ=America/Bogota \
    MIKAIRO_CONTAINER=1 \
    PNPM_HOME=/pnpm \
    PNPM_STORE_DIR=/pnpm/store \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    COREPACK_HOME=/pnpm/corepack \
    pnpm_config_virtual_store_dir=/opt/pnpm-virtual \
    PATH=/app/web/node_modules/.bin:/app/node_modules/.bin:$PATH
# Everything below runs as the image's `node` user (UID 1000), so files the
# dev servers write into the bind-mounted checkout belong to the host user.
# The virtual store lives outside /app: the node_modules folders under the
# mounted checkout (anonymous volumes) then hold only symlinks, cheap to copy.
RUN corepack enable && mkdir -p /app /pnpm/store /opt/pnpm-virtual \
    && chown node:node /app /pnpm /pnpm/store /opt/pnpm-virtual
USER node
WORKDIR /app
# The pnpm version is the packageManager field of package.json.
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The package scripts call it; inside the image it runs the command directly.
COPY --chown=node:node scripts/node-container.sh scripts/
RUN corepack install
COPY --chown=node:node web/package.json web/
# The build tooling of a frontend lives in devDependencies, so deps installs
# the whole dependency tree of web from the lockfile.
RUN --mount=type=cache,id=mikairo-pnpm-store,target=/pnpm/store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --filter "web..." --store-dir /pnpm/store

FROM deps AS dev
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# Root only for the system packages: git (api:types and api:check resolve the
# repository root with it) and the browser's libraries.
USER root
RUN apt-get update \
    && apt-get install --yes --no-install-recommends git \
    && cd web && ./node_modules/.bin/playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
USER node
COPY --chown=node:node api/openapi.yaml api/openapi.yaml
COPY --chown=node:node ui/docs/design ui/docs/design
COPY --chown=node:node web/ web/
WORKDIR /app/web
# pnpm 11 checks the workspace before `pnpm run`/`exec` and installs what it
# finds missing: the other components of the mounted checkout. Dependencies
# come only from the image (nothing installs at start).
ENV pnpm_config_verify_deps_before_run=false
EXPOSE 5174
CMD ["pnpm", "exec", "vite", "--host", "0.0.0.0", "--port", "5174", "--strictPort"]

FROM deps AS build
ENV pnpm_config_verify_deps_before_run=false
COPY --chown=node:node web/ web/
WORKDIR /app/web
ARG VITE_APP_NAME="Mi Kairo"
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_DEFAULT_LANGUAGE=es
ARG VITE_SUPPORT_EMAIL=
ARG VITE_PRIVACY_POLICY_URL=
ENV VITE_APP_NAME=$VITE_APP_NAME \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_DEFAULT_LANGUAGE=$VITE_DEFAULT_LANGUAGE \
    VITE_SUPPORT_EMAIL=$VITE_SUPPORT_EMAIL \
    VITE_PRIVACY_POLICY_URL=$VITE_PRIVACY_POLICY_URL \
    VITE_MOCKS=
RUN pnpm exec vite build && pnpm run size

# Unprivileged Nginx: runs as UID 101 and listens on 8080. The files stay owned
# by root, read-only for that user.
FROM nginxinc/nginx-unprivileged:1.29-alpine@sha256:0c79d56aee561a1d81c63f00eee5fb5fe29279560cdc55e91425133104c7fbe6 AS runtime
ENV TZ=America/Bogota
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/index.html || exit 1
