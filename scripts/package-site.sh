#!/usr/bin/env bash
# Turn the static output of a site image (`build` stage of page/Dockerfile or
# docs/Dockerfile) into .vercel/output, ready for `vercel deploy --prebuilt`.
# Used by .github/workflows/sites.yml. Uploads nothing and needs no token.
#
# Usage: [PROJECT_ID=... ORG_ID=...] scripts/package-site.sh <page|docs> <image>
set -euo pipefail

site="${1:-}" image="${2:-}"
if [[ ! "$site" =~ ^(page|docs)$ || -z "$image" ]]; then
  echo "usage: $0 <page|docs> <image>" >&2
  exit 2
fi
cd "$(dirname "${BASH_SOURCE[0]}")/.."

rm -rf "$site/dist" .vercel
container="$(docker create "$image")"
trap 'docker rm "$container" >/dev/null' EXIT
docker cp --quiet "$container:/app/$site/dist" "$site/dist"

mkdir .vercel
# Vercel's Root Directory of each project is the component folder.
printf '{"projectId":"%s","orgId":"%s","settings":{"framework":null,"rootDirectory":"%s"}}\n' \
  "${PROJECT_ID:-local}" "${ORG_ID:-local}" "$site" >.vercel/project.json
npx --yes "${VERCEL_CLI:-vercel@69.1.0}" build --prod --yes

for file in config.json static/index.html static/404.html; do
  [[ -s ".vercel/output/$file" ]] || { echo "missing .vercel/output/$file" >&2; exit 1; }
done
grep -q 'Content-Security-Policy' .vercel/output/config.json \
  || { echo "the security headers of $site/vercel.json are not in the output" >&2; exit 1; }
echo "$site: $(find .vercel/output/static -type f | wc -l) files in .vercel/output"
