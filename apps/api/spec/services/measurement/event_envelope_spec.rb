# frozen_string_literal: true

require "rails_helper"

RSpec.describe Measurement::EventEnvelope do
  let(:workspace_id) { SecureRandom.uuid }
  let(:event_id) { SecureRandom.uuid }
  let(:occurred_at) { Time.utc(2026, 7, 3, 12, 0, 0) }

  it "normalizes and fingerprints a registered event" do
    envelope = described_class.build!(
      event_id: event_id,
      event_name: "capture_published",
      workspace_id: workspace_id,
      occurred_at: occurred_at.iso8601,
      properties: { channel: "form" }
    )

    expect(envelope.day).to eq(Date.new(2026, 7, 3))
    expect(envelope.properties).to eq("channel" => "form")
    expect(envelope.fingerprint).to match(/\A[0-9a-f]{64}\z/)
  end

  it "rejects unregistered names" do
    expect do
      described_class.build!(
        event_id: event_id,
        event_name: "made_up_event",
        workspace_id: workspace_id,
        occurred_at: occurred_at
      )
    end.to raise_error(Measurement::InvalidEvent) { |error| expect(error.code).to eq("unknown_event") }
  end

  it "requires experiment context for exposure events" do
    expect do
      described_class.build!(
        event_id: event_id,
        event_name: "experiment_exposed",
        workspace_id: workspace_id,
        occurred_at: occurred_at
      )
    end.to raise_error(Measurement::InvalidEvent) { |error| expect(error.code).to eq("missing_event_context") }
  end
end
