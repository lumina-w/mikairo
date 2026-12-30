# syntax=docker/dockerfile:1
# mikairo-api image: one image for api, worker and beat. Built with the
# repository root as context (`docker build --file api/Dockerfile .`);
# api/Dockerfile.dockerignore keeps every other folder out of it.
# Stages (container dependencies standard, engineering-standards):
#   deps     production dependencies from uv.lock, nothing else
#   dev      deps plus the dev dependency group and uv; local compose and CI
#   build    deps plus the source and collected static files
#   runtime  what staging and production run; the default target
# Dependencies install only here, when the image is built. A source change
# reuses the dependency layers; only a pyproject.toml or uv.lock change
# reinstalls them.
#
# PYTHON_VERSION comes from api/.python-version (Compose and CI pass it). Base
# images are pinned by digest; the deps stage fails when the pinned Python
# image does not match PYTHON_VERSION, so a version bump also needs a new
# digest.
ARG PYTHON_VERSION

FROM ghcr.io/astral-sh/uv:0.13.13@sha256:b22461f453ec935bce4a4c3f81f6a0b108868936a28d19ba268187a561bb27af AS uv

FROM python:${PYTHON_VERSION}-slim@sha256:b70a7fb3e60ceaf202ec9643be7d05cfddd334840ec58c54cda64242d743e41d AS deps
ARG PYTHON_VERSION
RUN python -c 'import platform, sys; v, want = platform.python_version(), sys.argv[1]; sys.exit(0 if v == want or v.startswith(want + ".") else f"python image is {v}, .python-version is {want}")' "${PYTHON_VERSION:?PYTHON_VERSION build argument is required}"
ENV UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_PYTHON_DOWNLOADS=never \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy
WORKDIR /build
COPY api/pyproject.toml api/uv.lock api/.python-version ./
RUN --mount=from=uv,source=/uv,target=/bin/uv \
    --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-install-project

FROM deps AS dev
COPY --from=uv /uv /usr/local/bin/uv
# GNU gettext for `pnpm --filter api run i18n` (makemessages, compilemessages).
RUN apt-get update \
    && apt-get install -y --no-install-recommends gettext \
    && rm -rf /var/lib/apt/lists/*
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-install-project
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH
WORKDIR /app
# The checkout is bind-mounted at /workspace (local compose and CI) and the
# commands run from /workspace/api; this copy only makes the image usable on
# its own. The virtualenv stays in /opt/venv, outside the mount.
COPY api/ .
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

FROM deps AS build
COPY api/ .
# Build-time placeholders only: collectstatic imports the production settings,
# which fail closed without these. None of them is a real value.
RUN DJANGO_SETTINGS_MODULE=config.settings.production \
    SECRET_KEY=build-only APP_NAME=build APP_URL=https://build.invalid \
    DATABASE_URL=postgres://build@localhost/build ALLOWED_HOSTS=build.invalid \
    CSRF_TRUSTED_ORIGINS=https://build.invalid CORS_ALLOWED_ORIGINS=https://build.invalid \
    AUDIT_HASH_KEY=build ADMIN_URL_PATH=build CALENDAR_TOKEN_KEYS=build \
    CATALOG_PRODUCT_SLUG=build CATALOG_DOCS_URL=https://build.invalid \
    /opt/venv/bin/python manage.py collectstatic --noinput

FROM python:${PYTHON_VERSION}-slim@sha256:b70a7fb3e60ceaf202ec9643be7d05cfddd334840ec58c54cda64242d743e41d AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH \
    DJANGO_SETTINGS_MODULE=config.settings.production \
    EXPORT_STORAGE_PATH=/app/var/exports
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --home-dir /app --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=build /opt/venv /opt/venv
COPY --from=build --chown=app:app /build /app
RUN mkdir -p /app/var/exports && chown -R app:app /app/var
USER app
EXPOSE 8000
# The request carries the first ALLOWED_HOSTS entry as Host: with the
# production settings a bare 127.0.0.1 is a DisallowedHost (400), which kept
# the api unhealthy and made `compose up --wait` in deploy.sh fail.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["python", "-c", "import os, sys, urllib.request; host = os.environ.get('ALLOWED_HOSTS', 'localhost').split(',')[0].strip() or 'localhost'; req = urllib.request.Request('http://127.0.0.1:8000/api/v1/health', headers={'Host': host, 'X-Forwarded-Proto': 'https'}); sys.exit(0 if urllib.request.urlopen(req, timeout=3).status == 200 else 1)"]
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--access-logfile", "-", "--no-control-socket"]
