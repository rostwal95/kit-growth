#!/usr/bin/env ruby
# frozen_string_literal: true

require "digest"
require "fileutils"
require "json"
require "open3"
require "rbconfig"
require "time"
require "tmpdir"

ROOT = File.expand_path("..", __dir__)
require File.join(ROOT, "apps/api/app/services/welcome_sequence_health/review_record")
ADAPTER = "apps/api/app/services/kit_api"
EVALUATOR = "scripts/evaluate_kit_rate_limit.rb"
RECORD = File.join(ROOT, "apps/web/lib/demo/maintenance/kitRateLimitRecordedRun.json")
BASELINE = "9168f98db34d40b73a9eda1cdc2142c69fd61352"

def git(*args)
  result, error, status = Open3.capture3("git", "-C", ROOT, *args)
  abort error unless status.success?
  result
end

def evaluate(*args, passes:)
  output, error, status = Open3.capture3(RbConfig.ruby, File.join(ROOT, EVALUATOR), *args)
  abort error unless status.exitstatus == (passes ? 0 : 1)
  report = JSON.parse(output)
  abort "Unexpected fixture verdicts" unless report.fetch("results").all? { |result| result.fetch("passed") == passes }
  report
end

def comparable(report)
  report.reject { |key, _| %w[started_at elapsed_ms runtime].include?(key) }
end

def repair_window(record)
  started_at = Time.iso8601(record.fetch("repair_started_at"))
  finished_at = Time.iso8601(record.fetch("repair_finished_at"))
  abort "Repair finish must follow the observed failure" unless finished_at > started_at
  abort "Repair finish must precede the independent verification" if finished_at > Time.now
  record.slice("repair_started_at", "repair_finished_at")
end

mode, argument = ARGV
abort "Usage: ruby scripts/record_kit_repair.rb --record [--observed rehearsal.json] or --verify [artifact path]" unless
  (mode == "--verify" && ARGV.size <= 2) ||
    (mode == "--record" && (ARGV.size == 1 || (argument == "--observed" && ARGV.size == 3)))

pinned_ruby = File.readlines(File.join(ROOT, ".tool-versions")).find { |line| line.start_with?("ruby ") }.split.fetch(1)
expected_runtime = "Ruby #{pinned_ruby}"
abort "Run this evidence command with mise exec and #{expected_runtime} (found Ruby #{RUBY_VERSION})" unless
  RUBY_VERSION == pinned_ruby

baseline = Dir.mktmpdir("kit-maintenance-baseline") do |directory|
  %w[error.rb retry_policy.rb].each do |file|
    File.binwrite(File.join(directory, file), git("show", "#{BASELINE}:#{ADAPTER}/#{file}"))
  end
  FileUtils.cp(File.join(ROOT, ADAPTER, "response_parser.rb"), directory)
  evaluate(directory, passes: false)
end
candidate = evaluate(passes: true)
contract = {
  "baseline_revision" => BASELINE,
  "adapter_entrypoint_sha256" => Digest::SHA256.file(File.join(ROOT, ADAPTER, "fixture_client.rb")).hexdigest,
  "evaluator_sha256" => Digest::SHA256.file(File.join(ROOT, EVALUATOR)).hexdigest,
  "manifest_sha256" => candidate.fetch("manifest_sha256"),
  "candidate_sources" => candidate.fetch("sources")
}
# Pin presentation because the reviewed evidence hashes the diff bytes.
patch = git(
  "diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-relative",
  "--src-prefix=a/", "--dst-prefix=b/", "--unified=3", "--inter-hunk-context=0",
  "--abbrev=7", "--no-renames", "--diff-algorithm=myers", "--indent-heuristic",
  "-O#{File::NULL}", BASELINE, "--", "#{ADAPTER}/error.rb", "#{ADAPTER}/retry_policy.rb"
).strip
abort "Repair patch is empty" if patch.empty?

if mode == "--record"
  if argument == "--observed"
    observed = JSON.parse(File.read(ARGV.fetch(2)))
    abort "Observed repair does not match the pinned adapter and wire fixtures" unless
      observed.fetch("baseline_revision") == BASELINE &&
      observed.fetch("proposed_patch_sha256") == Digest::SHA256.hexdigest(patch) &&
      observed.fetch("adapter_entrypoint_sha256") == contract.fetch("adapter_entrypoint_sha256") &&
      observed.fetch("evaluator_sha256") == contract.fetch("evaluator_sha256") &&
      observed.fetch("recorded_fixture_manifest_sha256") == contract.fetch("manifest_sha256") &&
      observed.fetch("baseline").fetch("runtime") == expected_runtime &&
      observed.fetch("candidate").fetch("runtime") == expected_runtime &&
      comparable(observed.fetch("baseline")) == comparable(baseline) &&
      comparable(observed.fetch("candidate")) == comparable(candidate)
    window = repair_window(observed)
    unless Time.iso8601(observed.fetch("baseline").fetch("started_at")) <= Time.iso8601(window.fetch("repair_started_at")) &&
        Time.iso8601(window.fetch("repair_started_at")) < Time.iso8601(observed.fetch("candidate").fetch("started_at")) &&
        Time.iso8601(observed.fetch("candidate").fetch("started_at")) < Time.iso8601(window.fetch("repair_finished_at")) &&
        Time.iso8601(window.fetch("repair_finished_at")) <= Time.iso8601(baseline.fetch("started_at"))
      abort "Observed times must bracket the baseline failure and candidate pass before recording"
    end
  else
    prior = JSON.parse(File.read(RECORD))
    abort "A changed repair patch needs an observed rehearsal" unless prior.fetch("proposed_patch") == patch &&
      prior.fetch("evidence_digest") == WelcomeSequenceHealth::ReviewRecord.digest(prior)
    abort "Provide an observed rehearsal to initialize repair timing" unless prior.key?("repair_finished_at")
    window = repair_window(prior)
  end

  record = {
    "contract" => contract,
    "agent" => "Codex",
    "diagnosis" => "Kit returns a plain-text 429 without Retry-After. The adapter treated the missing hint as a one-second wait, causing premature retries.",
    **window,
    "proposed_patch" => patch,
    "baseline" => baseline,
    "candidate" => candidate
  }
  record["evidence_digest"] = WelcomeSequenceHealth::ReviewRecord.digest(record)
  File.write(RECORD, JSON.pretty_generate(record) + "\n")
else
  record = JSON.parse(File.read(RECORD))
  repair_window(record)
  abort "Recorded repair evidence is stale" unless record.fetch("contract") == contract &&
    record.fetch("evidence_digest") == WelcomeSequenceHealth::ReviewRecord.digest(record) && record.fetch("proposed_patch") == patch &&
    record.fetch("baseline").fetch("runtime") == expected_runtime && record.fetch("candidate").fetch("runtime") == expected_runtime &&
    comparable(record.fetch("baseline")) == comparable(baseline) && comparable(record.fetch("candidate")) == comparable(candidate)
end
digest = record.fetch("evidence_digest")

if mode == "--verify" && argument
  revision = ENV["GITHUB_SHA"]
  abort "CI checked out a different candidate" if revision && git("rev-parse", "HEAD").strip != revision
  artifact = {
    "candidate_revision" => revision,
    "github_run_id" => ENV["GITHUB_RUN_ID"],
    "evidence_digest" => digest,
    "proposed_patch_sha256" => Digest::SHA256.hexdigest(patch),
    "contract" => contract,
    "reviewed_record" => record,
    "baseline" => baseline,
    "candidate" => candidate
  }
  File.write(argument, JSON.pretty_generate(artifact) + "\n")
end
puts "Repair #{digest[0, 12]} verified against #{candidate.fetch("results").length} wire fixtures."
