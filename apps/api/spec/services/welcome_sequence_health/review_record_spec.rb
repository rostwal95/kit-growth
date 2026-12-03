# frozen_string_literal: true

require "rails_helper"

RSpec.describe WelcomeSequenceHealth::ReviewRecord do
  it "binds every reviewed field to a stable digest independent of key order" do
    report = { "diagnosis" => "Rate limited", "results" => [{ "observed" => "text/plain", "passed" => true }] }
    digest = described_class.digest(report)
    reordered = { "results" => [{ "passed" => true, "observed" => "text/plain" }],
      "evidence_digest" => digest, "diagnosis" => "Rate limited" }

    expect(described_class.digest(reordered)).to eq(digest)
    expect(described_class.digest(report.merge("diagnosis" => "Other diagnosis"))).not_to eq(digest)
    expect(described_class.digest(report.merge("results" => [{ "observed" => "application/json", "passed" => true }])))
      .not_to eq(digest)
  end
end
