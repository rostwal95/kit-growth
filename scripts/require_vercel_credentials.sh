#!/usr/bin/env bash
set -euo pipefail

environment_name="${1:-the selected GitHub environment}"
required_secrets=(
  VERCEL_TOKEN
  VERCEL_ORG_ID
  VERCEL_PROJECT_ID
)
if [[ "${2:-}" != "--deploy-only" ]]; then
  required_secrets+=(VERCEL_AUTOMATION_BYPASS_SECRET)
fi
missing_secrets=()

for secret_name in "${required_secrets[@]}"; do
  if [[ -z "${!secret_name:-}" ]]; then
    missing_secrets+=("${secret_name}")
  fi
done

if (( ${#missing_secrets[@]} > 0 )); then
  joined_missing="$(IFS=,; echo "${missing_secrets[*]}")"
  echo "::error title=Missing Vercel deployment secrets::${environment_name} is missing: ${joined_missing}. Add each value as a GitHub environment secret before rerunning this workflow." >&2
  echo "Configure each secret without printing its value: gh secret set SECRET_NAME --env ${environment_name}" >&2
  exit 1
fi

echo "Vercel deployment credentials are configured for ${environment_name}."
