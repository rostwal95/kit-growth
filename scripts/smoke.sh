#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${repo_root}"

api_health="$(curl --fail --silent --show-error http://localhost:3001/health)"
ruby -rjson -e '
  body = JSON.parse(ARGV.fetch(0))
  abort "health response missing services" unless body["services"].is_a?(Hash)
  failed = body["services"].reject { |_name, result| result["ok"] }
  abort "unhealthy services: #{failed.keys.join(", ")}" unless failed.empty?
  puts "API services healthy: #{body["services"].keys.join(", ")}"
' "${api_health}"

curl --fail --silent --show-error --location http://localhost:3000 >/dev/null
curl --fail --silent --show-error http://localhost:8025/api/v1/info >/dev/null
curl --fail --silent --show-error http://localhost:9000/minio/health/live >/dev/null

echo "Local stack smoke checks passed."
