#!/usr/bin/env bash
set -euo pipefail

failures=0

require_command() {
  local command_name="$1"
  if command -v "${command_name}" >/dev/null 2>&1; then
    printf '%-18s %s\n' "${command_name}" "$(command -v "${command_name}")"
  else
    printf '%-18s missing\n' "${command_name}"
    failures=$((failures + 1))
  fi
}

echo "Required commands"
require_command docker
require_command mise
require_command curl

if command -v docker >/dev/null 2>&1; then
  docker --version
  docker compose version
  docker compose config --quiet
fi

if command -v mise >/dev/null 2>&1; then
  mise exec -- node --version
  mise exec -- npm --version
  mise exec -- ruby --version
  mise exec -- bundle --version
fi

if [[ ${failures} -gt 0 ]]; then
  echo "Doctor found ${failures} missing requirement(s)."
  exit 1
fi

echo "Local prerequisites look ready."
