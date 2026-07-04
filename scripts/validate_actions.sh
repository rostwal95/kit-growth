#!/usr/bin/env bash
set -euo pipefail

workflow_dir=".github/workflows"

if [[ ! -d "${workflow_dir}" ]]; then
  echo "No GitHub Actions workflows found." >&2
  exit 1
fi

ruby -ryaml -e '
  files = Dir[File.join(ARGV.fetch(0), "*.{yml,yaml}")]
  abort "No workflow files found" if files.empty?
  files.each do |file|
    YAML.safe_load_file(file, aliases: true)
    puts "valid yaml: #{file}"
  end
' "${workflow_dir}"

bash -n scripts/require_vercel_credentials.sh

for workflow in deploy-preview.yml deploy-production.yml; do
  workflow_path="${workflow_dir}/${workflow}"
  grep -Fq 'VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}' "${workflow_path}" || {
    echo "${workflow_path} must expose VERCEL_TOKEN through the masked job environment." >&2
    exit 1
  }
  grep -Fq 'scripts/require_vercel_credentials.sh' "${workflow_path}" || {
    echo "${workflow_path} must verify deployment credentials before installing dependencies." >&2
    exit 1
  }
  if grep -Fq -- '--token="${{ secrets.VERCEL_TOKEN }}"' "${workflow_path}"; then
    echo "${workflow_path} must pass the validated VERCEL_TOKEN environment variable." >&2
    exit 1
  fi
done

echo "Vercel deployment credential guards are present."
