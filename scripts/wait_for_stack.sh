#!/usr/bin/env bash
set -euo pipefail

wait_for_url() {
  local name="$1"
  local url="$2"
  local attempts="${3:-60}"

  for ((attempt = 1; attempt <= attempts; attempt += 1)); do
    if curl --fail --silent --show-error --max-time 3 "${url}" >/dev/null 2>&1; then
      echo "${name} is ready: ${url}"
      return 0
    fi
    sleep 2
  done

  echo "Timed out waiting for ${name}: ${url}" >&2
  return 1
}

wait_for_url "Rails API" "http://localhost:3001/health"
wait_for_url "Next.js web" "http://localhost:3000"
