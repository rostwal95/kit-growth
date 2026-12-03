#!/usr/bin/env bash
set -euo pipefail

target="${1:-}"
archive="${2:-}"
candidate_sha="${3:-}"
[[ "${candidate_sha}" =~ ^[0-9a-f]{40}$ ]]

case "${target}" in
  preview) deployment_flags=(--target=preview) ;;
  production) deployment_flags=(--prod --skip-domain) ;;
  *) echo "Select preview or staged production." >&2; exit 1 ;;
esac

bundle="$(mktemp -d)"
trap 'rm -rf "${bundle}"' EXIT
output="${bundle}/.vercel/output"
mkdir -p "${output}"
# The build emits relative function aliases. Keep those links while refusing
# archive paths, link targets, or special files outside the output tree.
python3 - "${archive}" "${output}" <<'PY'
import sys
import tarfile

if not hasattr(tarfile, "data_filter"):
    raise SystemExit("Publishing requires Python with the safe tar extraction filter.")
with tarfile.open(sys.argv[1], "r:gz") as bundle:
    bundle.extractall(sys.argv[2], filter="data")
PY
test "$(cat "${output}/static/__release_sha.txt")" = "${candidate_sha}"
jq -e '.version == 3' "${output}/config.json" >/dev/null
jq -e --arg target "${target}" '.target == $target' "${output}/builds.json" >/dev/null

bash "$(dirname "${BASH_SOURCE[0]}")/require_vercel_credentials.sh" "${target}" --deploy-only >&2
[[ "${VERCEL_PROJECT_ID}" =~ ^[a-zA-Z0-9_-]+$ && "${VERCEL_ORG_ID}" =~ ^[a-zA-Z0-9_-]+$ ]]
project_endpoint="https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}"
vars_endpoint="https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/env?decrypt=false"
if [[ "${VERCEL_ORG_ID}" == team_* ]]; then
  project_endpoint+="?teamId=${VERCEL_ORG_ID}"
  vars_endpoint+="&teamId=${VERCEL_ORG_ID}"
fi

vercel_get() {
  curl --fail --silent --show-error --max-time 20 -H "Authorization: Bearer ${VERCEL_TOKEN}" "$1"
}

if ! vercel_get "${project_endpoint}" |
  jq -e --arg id "${VERCEL_PROJECT_ID}" '
    .id == $id and .rootDirectory == "apps/web" and .autoExposeSystemEnvs == false
    and (.oidcTokenConfig == null or .oidcTokenConfig.enabled == false)
  ' >/dev/null 2>&1; then
  echo "Verify the Vercel project root is apps/web and automatic System Environment Variables and OIDC are disabled." >&2
  exit 1
fi

if ! vercel_get "${vars_endpoint}" |
  jq -e --arg target "${target}" '
    def other_targets:
      (.target | if type == "string" then [.] else . end) as $targets
      | ($targets | type == "array" and length > 0)
        and all($targets[]; . == "development" or . == "preview" or . == "production")
        and ($targets | index($target) == null);
    (.envs | type == "array") and .pagination.next == null
    and all(.envs[];
      other_targets or (
        (.key == "APP_RUNTIME" or .key == "NEXT_PUBLIC_APP_RUNTIME" or .key == "NEXT_PUBLIC_EXTERNAL_EGRESS")
        and (.type == "plain" or .type == "encrypted")
        and .visibility != "secret" and .system != true and .configurationId == null
        and .edgeConfigId == null and .sunsetSecretId == null
      ))
  ' >/dev/null 2>&1; then
  echo "The Vercel project environment could not be verified or contains variables outside the demo allowlist." >&2
  exit 1
fi

if [[ "${VERCEL_ORG_ID}" == team_* ]] &&
  ! vercel_get "https://api.vercel.com/v1/env?projectId=${VERCEL_PROJECT_ID}&teamId=${VERCEL_ORG_ID}" |
  jq -e '(.data | type == "array" and length == 0) and (.pagination | type == "object" and has("next") and .next == null)' >/dev/null 2>&1; then
  echo "Verify the Vercel demo project has no linked team environment variables." >&2
  exit 1
fi

# The CLI validates the configured project root. Only prebuilt data is present
# on this runner, and the source root is empty to keep code out of publishing.
mkdir -p "${bundle}/apps/web"
cd "${RUNNER_TEMP}"
url="$("${RUNNER_TEMP}/vercel-cli/node_modules/.bin/vercel" deploy --cwd "${bundle}" --prebuilt --yes \
  "${deployment_flags[@]}" --token="${VERCEL_TOKEN}" \
  --env APP_RUNTIME=demo --env NEXT_PUBLIC_APP_RUNTIME=demo --env NEXT_PUBLIC_EXTERNAL_EGRESS=disabled)"

if [[ ! "${url}" =~ ^https://[a-z0-9-]+\.vercel\.app$ ]]; then
  echo "Expected an immutable Vercel deployment URL." >&2
  exit 1
fi
printf 'url=%s\n' "${url}"
