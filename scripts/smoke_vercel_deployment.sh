#!/usr/bin/env bash
set -euo pipefail

deployment_url="${1:-}"
deployment_url="${deployment_url%/}"
if [[ ! "${deployment_url}" =~ ^https://[a-z0-9-]+\.vercel\.app$ ]]; then
  echo "Protected smoke requires an immutable Vercel deployment URL." >&2
  exit 1
fi
if [[ -z "${VERCEL_AUTOMATION_BYPASS_SECRET:-}" ]]; then
  echo "Set VERCEL_AUTOMATION_BYPASS_SECRET for the selected environment." >&2
  exit 1
fi

smoke_dir="$(mktemp -d)"
trap 'rm -rf "${smoke_dir}"' EXIT
cookie_file="${smoke_dir}/cookies"

# Only the first request carries the bypass header. Redirects are disabled on
# this request, and subsequent requests use the origin-bound cookie.
curl -q --fail --silent --show-error --max-time 30 \
  --header "x-vercel-protection-bypass: ${VERCEL_AUTOMATION_BYPASS_SECRET}" \
  --header "x-vercel-set-bypass-cookie: true" \
  --cookie-jar "${cookie_file}" --output /dev/null \
  "${deployment_url}/onboarding/video-preview.png"

if ! awk -F '\t' -v host="${deployment_url#https://}" '
  NF == 7 {
    sub(/^#HttpOnly_/, "", $1)
    sub(/^\./, "", $1)
    if ($1 == host) found = 1
  }
  END { exit !found }
' "${cookie_file}"; then
  echo "Vercel did not issue a deployment-scoped cookie." >&2
  exit 1
fi

# Keep the bypass secret out of the shared route and release checks.
unset VERCEL_AUTOMATION_BYPASS_SECRET
shift
KIT_VERCEL_SMOKE_COOKIE_FILE="${cookie_file}" \
  bash "$(dirname "${BASH_SOURCE[0]}")/smoke_public_demo.sh" "${deployment_url}" "$@"
