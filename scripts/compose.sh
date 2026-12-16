#!/usr/bin/env bash
# docker compose for the local stack (compose.yml, project mikairo-api,
# .env.local), with the toolchain versions read from their files: Python from
# api/.python-version and Node from .nvmrc (container dependencies standard).
#
# Usage: scripts/compose.sh <compose arguments...>
#   scripts/compose.sh up --build --renew-anon-volumes web
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ ! -f "$root/.env.local" ]]; then
  echo "Missing $root/.env.local: copy .env.example to .env.local first." >&2
  exit 1
fi
PYTHON_VERSION="$(cat "$root/api/.python-version")"
NODE_VERSION="$(cat "$root/.nvmrc")"
export PYTHON_VERSION NODE_VERSION
# --project-name wins over COMPOSE_PROJECT_NAME, which the VPS env files set.
exec docker compose --project-directory "$root" --project-name mikairo-api \
  --env-file "$root/.env.local" "$@"
