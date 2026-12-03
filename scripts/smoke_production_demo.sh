#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
web_root="${repo_root}/apps/web"
smoke_dir="$(mktemp -d)"
log_file="${smoke_dir}/server.log"
base_url="http://127.0.0.1:3100"

cd "${web_root}"

APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo mise exec -- ./node_modules/.bin/next start \
  -H 127.0.0.1 -p 3100 >"${log_file}" 2>&1 &
server_pid=$!

cleanup() {
  local exit_code=$?
  kill "${server_pid}" >/dev/null 2>&1 || true
  wait "${server_pid}" >/dev/null 2>&1 || true
  if (( exit_code != 0 )); then
    cat "${log_file}" >&2
  fi
  rm -rf "${smoke_dir}"
}
trap cleanup EXIT

get_demo() {
  local route="$1"
  local response_code
  if ! response_code="$(curl -q --fail --silent --show-error --max-time 5 \
    --output "${smoke_dir}/response" --write-out '%{http_code}' "${base_url}${route}")" ||
    [[ "${response_code}" != "200" ]]; then
    echo "Expected HTTP 200 for ${route}, received ${response_code:-no response}." >&2
    return 1
  fi
}

expect_copy() {
  if ! grep --fixed-strings --quiet "$1" "${smoke_dir}/response"; then
    echo "Missing expected page copy: $1" >&2
    return 1
  fi
}

for _attempt in {1..60}; do
  if ! kill -0 "${server_pid}" 2>/dev/null; then
    echo "Production demo exited before it was ready." >&2
    exit 1
  fi
  if get_demo "/" 2>/dev/null; then
    get_demo "/demo"
    expect_copy "Preparing your demo workspace"
    get_demo "/dashboard/insights"
    # Subscribers renders its real list after browser-local state hydrates.
    get_demo "/grow/subscribers"
    get_demo "/signup"
    expect_copy "Public demo mode"
    get_demo "/onboarding/video-preview.png"
    if ! cmp -s "${smoke_dir}/response" "${web_root}/public/onboarding/video-preview.png"; then
      echo "Workspace preview differs from the bundled poster." >&2
      exit 1
    fi
    echo "Production demo smoke passed."
    exit 0
  fi
  sleep 1
done

echo "Production demo failed to start." >&2
exit 1
