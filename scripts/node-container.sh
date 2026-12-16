#!/usr/bin/env bash
# Runs a command of a JavaScript component in its Compose service (the `dev`
# stage of <component>/Dockerfile, the checkout mounted at /app), so the
# workstation needs no node_modules (container dependencies standard). Inside
# that container (MIKAIRO_CONTAINER=1, set by the images) it runs the command
# directly, so the same package.json script works on both sides.
#
# Usage: scripts/node-container.sh <service> [--tty] -- <command...>
#   service  web, ui, page or docs
#   --tty    keep a terminal attached (watch modes)
set -euo pipefail

service="${1:?Usage: $0 <service> [--tty] -- <command...>}"
shift
tty=(-T)
while [[ $# -gt 0 ]]; do
  case "$1" in
    --tty) tty=() ;;
    --) shift; break ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done
[[ $# -gt 0 ]] || { echo "Usage: $0 <service> [--tty] -- <command...>" >&2; exit 2; }

if [[ "${MIKAIRO_CONTAINER:-}" == "1" ]]; then
  exec "$@"
fi

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# A running service (the dev server) takes the command directly; otherwise a
# one-off container of the same image.
if [[ -n "$("$root/scripts/compose.sh" ps --quiet --status running "$service" 2>/dev/null)" ]]; then
  exec "$root/scripts/compose.sh" exec "${tty[@]}" -e CI "$service" "$@"
fi
exec "$root/scripts/compose.sh" run --rm --no-deps "${tty[@]}" -e CI "$service" "$@"
