#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || -z "${1}" ]]; then
  echo "Usage: $0 https://deployment.example" >&2
  exit 1
fi

deployment_url="${1%/}"
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
web_root="${repo_root}/apps/web"
case "${deployment_url}" in
  https://*) ;;
  *)
    echo "Vercel deployment smoke requires an HTTPS deployment URL." >&2
    exit 1
    ;;
esac

vercel_curl() {
  (
    cd "${web_root}"
    if [[ -n "${VERCEL_TOKEN:-}" ]]; then
      npx --yes vercel@54.20.1 curl "$@" --token="${VERCEL_TOKEN}"
    else
      npx --yes vercel@54.20.1 curl "$@"
    fi
  )
}

routes=(
  "/"
  "/demo"
  "/dashboard"
  "/dashboard/insights"
  "/grow/subscribers"
  "/automations/integrations"
  "/signup"
)

for route in "${routes[@]}"; do
  vercel_curl "${route}" \
    --deployment "${deployment_url}" \
    --fail \
    --max-time 30 \
    --output /dev/null \
    --retry 8 \
    --retry-all-errors \
    --show-error \
    --silent
  echo "reachable through Vercel protection: ${route}"
done

header_file="$(mktemp)"
trap 'rm -f "${header_file}"' EXIT

vercel_curl / \
  --deployment "${deployment_url}" \
  --dump-header "${header_file}" \
  --fail \
  --max-time 30 \
  --output /dev/null \
  --retry 8 \
  --retry-all-errors \
  --show-error \
  --silent

headers="$(tr -d '\r' <"${header_file}")"

require_header() {
  local name="$1"
  local expected="$2"

  if ! grep -Eiq "^${name}:.*${expected}" <<<"${headers}"; then
    echo "Missing or invalid ${name} header; expected pattern: ${expected}" >&2
    exit 1
  fi

  echo "header through Vercel protection: ${name}"
}

require_header "content-security-policy" "connect-src 'self'"
require_header "content-security-policy" "frame-ancestors 'none'"
require_header "cross-origin-opener-policy" "same-origin"
require_header "permissions-policy" "camera=\(\)"
require_header "referrer-policy" "strict-origin-when-cross-origin"
require_header "strict-transport-security" "max-age=31536000"
require_header "x-content-type-options" "nosniff"
require_header "x-frame-options" "DENY"

echo "Protected Vercel deployment smoke passed: ${deployment_url}"
