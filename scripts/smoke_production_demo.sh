#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
web_root="${repo_root}/apps/web"
log_file="${TMPDIR:-/tmp}/kit-growth-demo-server.log"

cd "${web_root}"

APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo mise exec -- npm run start -- -p 3100 >"${log_file}" 2>&1 &
server_pid=$!

cleanup() {
  kill "${server_pid}" >/dev/null 2>&1 || true
  wait "${server_pid}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

for _attempt in {1..60}; do
  if curl --fail --silent --show-error http://localhost:3100 >/dev/null 2>&1; then
    curl --fail --silent --show-error http://localhost:3100/demo \
      | grep --quiet "Preparing your demo workspace"
    curl --fail --silent --show-error http://localhost:3100/dashboard/insights >/dev/null
    curl --fail --silent --show-error http://localhost:3100/grow/subscribers \
      | grep --quiet "Subscribers"
    curl --fail --silent --show-error http://localhost:3100/signup \
      | grep --quiet "Public demo mode"
    echo "Production demo smoke passed."
    exit 0
  fi
  sleep 1
done

cat "${log_file}" >&2
echo "Production demo failed to start." >&2
exit 1
