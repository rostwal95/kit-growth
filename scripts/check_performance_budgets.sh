#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
web_root="${repo_root}/apps/web"

if [[ ! -f "${web_root}/.next/BUILD_ID" ]]; then
  (
    cd "${web_root}"
    APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo mise exec -- npm run build
  )
fi

sum_files() {
  local pattern="$1"
  find "${web_root}/.next/static" -type f -name "${pattern}" -print0 \
    | xargs -0 wc -c 2>/dev/null \
    | awk 'END { print $1 + 0 }'
}

static_kib="$(du -sk "${web_root}/.next/static" | awk '{print $1}')"
server_kib="$(du -sk "${web_root}/.next/server" | awk '{print $1}')"
javascript_bytes="$(sum_files '*.js')"
route_count="$(find "${web_root}/.next/server/app" -type f -name 'page.js' | wc -l | tr -d ' ')"

max_static_kib=6144
max_server_kib=51200
max_javascript_bytes=4000000
max_routes=60

failed=0
if (( static_kib > max_static_kib )); then
  echo "Static asset budget exceeded: ${static_kib} KiB > ${max_static_kib} KiB" >&2
  failed=1
fi
if (( server_kib > max_server_kib )); then
  echo "Server artifact budget exceeded: ${server_kib} KiB > ${max_server_kib} KiB" >&2
  failed=1
fi
if (( javascript_bytes > max_javascript_bytes )); then
  echo "JavaScript budget exceeded: ${javascript_bytes} bytes > ${max_javascript_bytes} bytes" >&2
  failed=1
fi
if (( route_count > max_routes )); then
  echo "Route budget exceeded: ${route_count} > ${max_routes}" >&2
  failed=1
fi

printf 'Performance budgets: static=%s/%s KiB, server=%s/%s KiB, js=%s/%s bytes, routes=%s/%s\n' \
  "${static_kib}" "${max_static_kib}" \
  "${server_kib}" "${max_server_kib}" \
  "${javascript_bytes}" "${max_javascript_bytes}" \
  "${route_count}" "${max_routes}"

exit "${failed}"
