#!/usr/bin/env ruby
# frozen_string_literal: true

require "digest"
require "json"
require "time"

root = File.expand_path("..", __dir__)
candidate_dir = File.join(root, "apps/api/app/services/kit_api")
implementation_dir = ARGV.fetch(0, candidate_dir)
require File.expand_path("retry_policy", implementation_dir)
require File.expand_path("response_parser", implementation_dir)
require File.join(candidate_dir, "fixture_replay")

manifest_path = ARGV.fetch(1, File.join(root, "apps/web/lib/demo/maintenance/kitRateLimitFixtures.json"))
manifest_bytes = File.binread(manifest_path)
manifest = JSON.parse(manifest_bytes)
started_at = Time.now.utc
started = Process.clock_gettime(Process::CLOCK_MONOTONIC)

results = manifest.fetch("fixtures").map do |fixture|
  result = KitApi::FixtureReplay.call(scenario: fixture.merge("max_attempts" => manifest.fetch("max_attempts")))
  actual = JSON.parse(JSON.generate(result))
  {
    id: fixture.fetch("id"),
    sha256: Digest::SHA256.hexdigest(JSON.generate(fixture)),
    passed: fixture.fetch("expected") == actual,
    actual: actual
  }
end

puts JSON.pretty_generate(
  started_at: started_at.iso8601(3),
  elapsed_ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1_000).round(3),
  runtime: "Ruby #{RUBY_VERSION}",
  manifest_sha256: Digest::SHA256.hexdigest(manifest_bytes),
  sources: %w[error.rb response_parser.rb retry_policy.rb fixture_replay.rb].to_h do |file|
    source_dir = file == "fixture_replay.rb" ? candidate_dir : implementation_dir
    [file, Digest::SHA256.file(File.join(source_dir, file)).hexdigest]
  end,
  results: results
)
exit(results.all? { |result| result.fetch(:passed) } ? 0 : 1)
