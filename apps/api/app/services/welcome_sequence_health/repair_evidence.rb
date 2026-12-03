# frozen_string_literal: true

require "digest"
require "json"

module WelcomeSequenceHealth
  module RepairEvidence
    FIXTURE_IDS = Manifest::WORKFLOWS.values.flat_map(&:repair_fixture_ids).uniq.freeze

    def self.directory
      web_root = Pathname(ENV.fetch("WEB_APP_ROOT", Rails.root.join("../web").to_s))
      web_root.join("lib/demo/maintenance")
    end
    private_class_method :directory

    def self.digest
      record = JSON.parse(directory.join("kitRateLimitRecordedRun.json").read)
      contract = record.fetch("contract")
      adapter = Rails.root.join("app/services/kit_api")
      sources = %w[error.rb fixture_replay.rb response_parser.rb retry_policy.rb].index_with do |name|
        Digest::SHA256.file(adapter.join(name)).hexdigest
      end
      valid_files = contract.fetch("candidate_sources") == sources &&
        contract.fetch("adapter_entrypoint_sha256") == Digest::SHA256.file(adapter.join("fixture_client.rb")).hexdigest &&
        contract.fetch("manifest_sha256") == Digest::SHA256.file(directory.join("kitRateLimitFixtures.json")).hexdigest
      evidence_digest = ReviewRecord.digest(record)
      results = record.fetch("candidate").fetch("results")
      valid_results = (FIXTURE_IDS - results.map { |result| result.fetch("id") }).empty? &&
        results.all? { |result| result.fetch("passed") == true }
      return evidence_digest if valid_files && valid_results && record.fetch("evidence_digest") == evidence_digest

      unavailable!
    rescue SystemCallError, JSON::ParserError, KeyError, NoMethodError, TypeError
      unavailable!
    end

    def self.fixture(fixture_id)
      unless FIXTURE_IDS.include?(fixture_id)
        raise Error.new("invalid_repair_fixture", "Choose a supported welcome repair fixture")
      end

      manifest = JSON.parse(directory.join("kitRateLimitFixtures.json").read)
      fixture = manifest.fetch("fixtures").find { |item| item.fetch("id") == fixture_id }
      return fixture.merge("max_attempts" => manifest.fetch("max_attempts")) if fixture

      unavailable!
    rescue SystemCallError, JSON::ParserError, KeyError, NoMethodError, TypeError
      unavailable!
    end

    def self.unavailable!
      raise Error.new("repair_evidence_unavailable", "The verified repair evidence is unavailable", status: :service_unavailable)
    end
    private_class_method :unavailable!
  end
end
