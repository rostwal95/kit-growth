#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 3 || -z "${1}" ]]; then
  echo "Usage: $0 https://deployment.example [expected-poster.png] [expected-sha]" >&2
  exit 1
fi

base_url="${1%/}"
poster="${2:-}"
expected_sha="${3:-}"
if [[ ! "${base_url}" =~ ^https://[a-zA-Z0-9.-]+$ ]]; then
  echo "Demo smoke requires an HTTPS deployment origin." >&2
  exit 1
fi
if [[ -n "${poster}" && ! -r "${poster}" ]]; then
  echo "The expected poster file could not be read." >&2
  exit 1
fi
if [[ -n "${expected_sha}" && ! "${expected_sha}" =~ ^[0-9a-f]{40}$ ]]; then
  echo "An expected release marker must be a full commit SHA." >&2
  exit 1
fi

smoke_dir="$(mktemp -d)"
trap 'rm -rf "${smoke_dir}"' EXIT
surface="Public"
if [[ -n "${KIT_VERCEL_SMOKE_COOKIE_FILE:-}" ]]; then
  surface="Protected"
fi

get_200() {
  local route="$1"
  shift
  local response_code
  if [[ -n "${KIT_VERCEL_SMOKE_COOKIE_FILE:-}" ]]; then
    set -- --cookie "${KIT_VERCEL_SMOKE_COOKIE_FILE}" "$@"
  fi

  if ! response_code="$(curl -q --fail --silent --show-error --max-time 30 \
    --retry 4 --retry-all-errors --retry-max-time 30 --write-out '%{http_code}' \
    "$@" "${base_url}${route}")" || [[ "${response_code}" != "200" ]]; then
    echo "Expected HTTP 200 for ${route}, received ${response_code:-no response}." >&2
    return 1
  fi
  echo "reachable: ${route}"
}

routes=(
  "/demo"
  "/dashboard"
  "/dashboard/insights"
  "/grow/subscribers"
  "/automations/integrations?app=welcome-sequence-health"
  "/signup"
  "/onboarding"
)

get_200 "/" --dump-header "${smoke_dir}/responses" --output /dev/null
awk '/^HTTP\// { headers = ""; next } { headers = headers $0 "\n" } END { printf "%s", headers }' \
  "${smoke_dir}/responses" > "${smoke_dir}/headers"
for route in "${routes[@]}"; do
  get_200 "${route}" --output /dev/null
done

get_200 "/onboarding/video-preview.png" --output "${smoke_dir}/poster.png"
if [[ "$(od -An -N8 -tx1 "${smoke_dir}/poster.png" | tr -d '[:space:]')" != 89504e470d0a1a0a ]]; then
  echo "Expected a PNG for the ${surface} workspace preview." >&2
  exit 1
fi
if [[ -n "${poster}" ]] && ! cmp -s "${poster}" "${smoke_dir}/poster.png"; then
  echo "${surface} poster differs from the candidate asset." >&2
  exit 1
fi
if [[ -n "${expected_sha}" ]]; then
  get_200 "/__release_sha.txt" --output "${smoke_dir}/release.txt"
  if [[ "$(cat "${smoke_dir}/release.txt")" != "${expected_sha}" ]]; then
    echo "${surface} deployment does not match the candidate commit." >&2
    exit 1
  fi
fi

require_header() {
  local name="$1"
  local expected="$2"

  if ! grep -Eiq "^${name}:.*${expected}" "${smoke_dir}/headers"; then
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

echo "${surface} demo smoke passed: ${base_url}"
