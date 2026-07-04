#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${repo_root}"

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env from credential-free defaults."
fi

mise install

(cd apps/web && mise exec -- npm ci)
(cd apps/api && mise exec -- bundle check) || (cd apps/api && mise exec -- bundle install)

echo "Bootstrap complete. Run 'make up-d' next."
