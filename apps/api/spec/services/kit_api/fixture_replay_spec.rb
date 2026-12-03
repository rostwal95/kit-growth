# frozen_string_literal: true

require "rails_helper"

RSpec.describe KitApi::FixtureReplay do
  let(:scenario) do
    {
      "max_attempts" => 3,
      "responses" => [
        { "status" => 429, "headers" => { "Content-Type" => "text/plain" }, "body" => "Retry later" },
        { "status" => 200, "headers" => {}, "body" => '{"subscriber":{"id":501}}', "available_after_seconds" => 60 }
      ]
    }
  end

  it "unlocks the response via the actual candidate backoff, without sleeping" do
    expect(described_class.call(scenario: scenario)).to eq(
      body: { "subscriber" => { "id" => 501 } }, status: 200, attempts: 2, retry_delays_seconds: [60],
      steps: [{ attempt: 1, elapsed_seconds: 0, status: 429 }, { attempt: 2, elapsed_seconds: 60, status: 200 }]
    )
  end

  it "keeps returning 429 when the retry budget ends before the provider can recover" do
    scenario.fetch("responses").last["available_after_seconds"] = 181

    expect(described_class.call(scenario: scenario)).to eq(
      body: nil, status: 429, attempts: 3, retry_delays_seconds: [60, 120],
      steps: [{ attempt: 1, elapsed_seconds: 0, status: 429 }, { attempt: 2, elapsed_seconds: 60, status: 429 },
        { attempt: 3, elapsed_seconds: 180, status: 429 }]
    )
  end
end
