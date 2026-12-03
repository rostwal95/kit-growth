#!/usr/bin/env bash
set -euo pipefail

for script in scripts/{build_vercel_candidate,require_vercel_credentials,publish_vercel_candidate,verify_release_candidate,smoke_vercel_deployment,smoke_public_demo}.sh; do
  bash -n "${script}"
done

ruby -ryaml <<'RUBY'
files = Dir[".github/workflows/*.{yml,yaml}"]
abort "No workflow files found" if files.empty?
workflows = files.to_h do |file|
  settings = YAML.safe_load(File.read(file), aliases: true)
  puts "valid yaml: #{file}"
  [File.basename(file), settings]
end

deployment = /\AVERCEL_(TOKEN|ORG_ID|PROJECT_ID|AUTOMATION_BYPASS_SECRET)\z/
%w[deploy-preview.yml deploy-production.yml].each do |file|
  workflow = workflows.fetch(file)
  jobs = workflow.fetch("jobs")
  ([workflow] + jobs.values).each do |section|
    abort "#{file} must scope deployment credentials to steps" if
      section.fetch("env", {}).keys.any? { |key| key.match?(deployment) }
  end
  jobs.each_value do |job|
    job.fetch("steps").each do |step|
      sensitive = step.fetch("env", {}).keys.grep(deployment)
      next if sensitive.empty?

      command = step.fetch("run", "")
      if sensitive.include?("VERCEL_TOKEN")
        abort "#{file} exposes the deployment token outside publishing" unless
          command.include?("publish_vercel_candidate.sh") || command.include?(%q{/.bin/vercel" promote})
      end
      if sensitive.include?("VERCEL_AUTOMATION_BYPASS_SECRET")
        abort "#{file} exposes the bypass secret outside protected smoke" unless
          command.include?("smoke_vercel_deployment.sh") || command.include?("npm run test:e2e")
      end
    end
  end
end

preview = workflows.fetch("deploy-preview.yml").fetch("jobs")
abort "A preview must pass an isolated credential-free job before publication" unless
  preview.fetch("deploy-preview")["needs"] == "verify" && !preview.fetch("verify").key?("environment")

production = workflows.fetch("deploy-production.yml").fetch("jobs").fetch("deploy-production")
steps = production.fetch("steps").map { |step| step.fetch("run", "") }
abort "Production must check the exact main CI result before upload and before promotion" unless
  steps.count { |command| command.include?("verify_release_candidate.sh") } == 2
abort "Production must check the promoted poster on the public alias" unless
  steps.last.include?("smoke_public_demo.sh") && steps.last.include?("video-preview.png")

puts "Deployment credential scopes and release gates are present."
RUBY
