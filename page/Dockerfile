# syntax=docker/dockerfile:1

# Stages of the container dependencies standard: deps, dev, build, runtime.
# Built from the repository root (the workspace lockfile lives there):
#   docker build --file page/Dockerfile --build-arg NODE_VERSION=$(cat .nvmrc) .
# page/Dockerfile.dockerignore keeps the other components out of the context.
# NODE_VERSION comes from .nvmrc; the digest pins the image of that version.
ARG NODE_VERSION

FROM node:${NODE_VERSION}-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS deps
ENV TZ=America/Bogota \
    MIKAIRO_CONTAINER=1 \
    PNPM_HOME=/pnpm \
    PNPM_STORE_DIR=/pnpm/store \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    COREPACK_HOME=/pnpm/corepack \
    pnpm_config_virtual_store_dir=/opt/pnpm-virtual \
    PATH=/app/page/node_modules/.bin:/app/node_modules/.bin:$PATH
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
COPY --chown=node:node page/package.json page/
# The build tooling lives in devDependencies, so deps installs the whole
# dependency tree of page from the lockfile.
RUN --mount=type=cache,id=mikairo-pnpm-store,target=/pnpm/store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --filter "page..." --store-dir /pnpm/store

COPY --chown=node:node ui/scripts/sync-brand-files.mjs ui/scripts/
COPY --chown=node:node ui/src/brands/generated/ ui/src/brands/generated/

FROM deps AS dev
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# Root only for the browser and its system libraries.
USER root
RUN cd page && ./node_modules/.bin/playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
USER node
COPY --chown=node:node page/ page/
WORKDIR /app/page
# pnpm 11 checks the workspace before `pnpm run`/`exec` and installs what it
# finds missing: the other components of the mounted checkout. Dependencies
# come only from the image (nothing installs at start).
ENV pnpm_config_verify_deps_before_run=false
EXPOSE 4321
CMD ["pnpm", "exec", "astro", "dev", "--host", "0.0.0.0", "--port", "4321"]

FROM deps AS build
ENV pnpm_config_verify_deps_before_run=false
COPY --chown=node:node page/ page/
WORKDIR /app/page
# Public values baked into the static site (/.env.example); sites.yml passes them.
ARG PUBLIC_APP_NAME
ARG PUBLIC_SITE_URL
ARG PUBLIC_APP_URL
ARG PUBLIC_SUPPORT_EMAIL
ARG PUBLIC_ANALYTICS_ID
ARG PUBLIC_LEAD_API_URL
ARG PUBLIC_LEAD_SITE_ORIGIN
ARG PUBLIC_TURNSTILE_SITE_KEY
ARG PUBLIC_TURNSTILE_SCRIPT_URL
ARG CONTACT_WHATSAPP
ARG CATALOG_API_URL
ARG VERCEL_ENV
RUN pnpm run build

# Unprivileged Nginx (UID 101, port 8080) serving the static output: the local
# production preview. Files stay owned by root, read-only for that user.
FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS runtime
ENV TZ=America/Bogota
COPY scripts/static-site.nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/page/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
