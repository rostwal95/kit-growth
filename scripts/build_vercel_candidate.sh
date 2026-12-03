#!/usr/bin/env bash
set -euo pipefail

target="${1:-}"
app_root="${2:-}"
candidate_sha="${3:-}"
case "${target}" in
  preview|production) ;;
  *) echo "Select preview or production build output." >&2; exit 1 ;;
esac
[[ "${candidate_sha}" =~ ^[0-9a-f]{40}$ ]]
test "$(git -C "${app_root}" rev-parse HEAD)" = "${candidate_sha}"
test ! -e "${app_root}/.vercel/project.json"

mkdir -p "${app_root}/.vercel"
# Give the CLI local project settings so it builds without linking or pulling
# from an account. Deployment IDs and environment values are absent here.
cat > "${app_root}/.vercel/project.json" <<'JSON'
{"orgId":"team_local_build","projectId":"prj_local_build","projectName":"kit-growth","settings":{"framework":"nextjs","buildCommand":"npm run build","installCommand":"npm ci","outputDirectory":null,"rootDirectory":null,"nodeVersion":"24.x"}}
JSON
touch "${app_root}/.vercel/.env.${target}.local"

APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo NEXT_PUBLIC_EXTERNAL_EGRESS=disabled \
NEXT_TELEMETRY_DISABLED=1 VERCEL_TELEMETRY_DISABLED=1 \
  "${RUNNER_TEMP}/vercel-cli/node_modules/.bin/vercel" build \
  --cwd "${app_root}" --target="${target}" --standalone --non-interactive

output="${app_root}/.vercel/output"
test -f "${output}/config.json"
cmp -s "${app_root}/public/onboarding/video-preview.png" "${output}/static/onboarding/video-preview.png"
printf '%s\n' "${candidate_sha}" > "${output}/static/__release_sha.txt"
tar -czf "${RUNNER_TEMP}/vercel-output.tar.gz" -C "${output}" .
