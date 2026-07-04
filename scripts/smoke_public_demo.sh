#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || -z "${1}" ]]; then
  echo "Usage: $0 https://deployment.example" >&2
  exit 1
fi

base_url="${1%/}"
case "${base_url}" in
  https://*) ;;
  *)
    echo "Public demo smoke requires an HTTPS deployment URL." >&2
    exit 1
    ;;
esac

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
  curl \
    --fail \
    --location \
    --max-time 30 \
    --retry 8 \
    --retry-all-errors \
    --show-error \
    --silent \
    "${base_url}${route}" \
    >/dev/null
  echo "reachable: ${route}"
done

headers="$({
  curl \
    --dump-header - \
    --fail \
    --location \
    --max-time 30 \
    --output /dev/null \
    --retry 8 \
    --retry-all-errors \
    --show-error \
    --silent \
    "${base_url}/"
} | tr -d '\r')"

require_header() {
  local name="$1"
  local expected="$2"

  if ! grep -Eiq "^${name}:.*${expected}" <<<"${headers}"; then
    echo "Missing or invalid ${name} header; expected pattern: ${expected}" >&2
    exit 1
  fi

  echo "header: ${name}"
}

require_header "content-security-policy" "connect-src 'self'"
require_header "content-security-policy" "frame-ancestors 'none'"
require_header "cross-origin-opener-policy" "same-origin"
require_header "permissions-policy" "camera=\(\)"
require_header "referrer-policy" "strict-origin-when-cross-origin"
require_header "strict-transport-security" "max-age=31536000"
require_header "x-content-type-options" "nosniff"
require_header "x-frame-options" "DENY"

echo "Public demo smoke passed: ${base_url}"
