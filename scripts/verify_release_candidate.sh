#!/usr/bin/env bash
set -euo pipefail

candidate_sha="${1:-}"
if [[ ! "${candidate_sha}" =~ ^[0-9a-f]{40}$ ]]; then
  echo "A full candidate commit SHA is required." >&2
  exit 1
fi

main_sha="$(gh api "repos/${GITHUB_REPOSITORY}/git/ref/heads/main" --jq '.object.sha')"
if [[ "${candidate_sha}" != "${main_sha}" ]]; then
  echo "Candidate must match the current main commit." >&2
  exit 1
fi

passed_sha="$(gh api --method GET \
  "repos/${GITHUB_REPOSITORY}/actions/workflows/ci.yml/runs" \
  -f branch=main -f event=push -f head_sha="${candidate_sha}" \
  -f per_page=1 --jq '.workflow_runs[0] | select(.conclusion == "success") | .head_sha')"
if [[ "${passed_sha}" != "${candidate_sha}" ]]; then
  echo "Full CI must pass on the exact main commit before deployment." >&2
  exit 1
fi
