# frozen_string_literal: true

require "rails_helper"

RSpec.describe WelcomeSequenceHealth::DeliveryIngest do
  let(:workspace) { Workspace.create!(name: "Fixture ingestion") }
  let(:connection_id) { SecureRandom.uuid }
  let(:input) { { workspace_id: workspace.id, connection_id: connection_id, form_id: "101", sequence_id: "201" } }
  let(:signer) { WelcomeSequenceHealth::Signature }
  let(:now) { Time.current }
  let(:event) do
    {
      "id" => SecureRandom.uuid,
      "type" => "subscriber.subscribed_to_form",
      "created" => now.utc.iso8601,
      "data" => {
        "subscriber" => { "id" => 15, "email_address" => "synthetic@example.invalid" },
        "form" => { "id" => 101 }
      }
    }
  end
  let(:body) { JSON.generate(delivery_id: 42, events: [event]) }

  it "binds raw byte signatures to a fresh timestamp and the selected connection" do
    ingest = described_class.new(**input)
    signature = signer.sign(body, connection_id: connection_id)
    stale_signature = signer.sign(body, connection_id: connection_id, now: 6.minutes.ago)
    other_signature = signer.sign(body, connection_id: SecureRandom.uuid)

    expect { ingest.call(" #{body}", signature) }.to raise_error(WelcomeSequenceHealth::Error, /signature/)
    expect { ingest.call(body, stale_signature) }.to raise_error(WelcomeSequenceHealth::Error, /signature/)
    expect { ingest.call(body, other_signature) }.to raise_error(WelcomeSequenceHealth::Error, /signature/)
    expect(workspace.events).to be_empty
  end

  it "deduplicates redelivery by event UUID and strips personal fields" do
    ingest = described_class.new(**input)
    expect(ingest.call(body, signer.sign(body, connection_id: connection_id))).to eq(event_count: 1, duplicate_count: 0)
    replay = JSON.generate(delivery_id: 43, events: [event])
    expect(ingest.call(replay, signer.sign(replay, connection_id: connection_id))).to eq(event_count: 1, duplicate_count: 1)
    expect(workspace.events.sole.properties).to include("provider_event_id" => event.fetch("id"))
    expect(workspace.events.sole.properties.to_json).not_to include("synthetic@example.invalid")
  end

  it "validates the whole batch before writing events" do
    invalid = event.deep_dup
    invalid["data"]["form"]["id"] = 404
    batch = JSON.generate(delivery_id: 42, events: [event, invalid])
    ingest = described_class.new(**input)

    expect do
      ingest.call(batch, signer.sign(batch, connection_id: connection_id))
    end.to raise_error(WelcomeSequenceHealth::Error, /payload was rejected/)
    expect(workspace.events).to be_empty
  end

  it "keeps the provider event bound to its first pair after the selected sequence changes" do
    signature = signer.sign(body, connection_id: connection_id)
    described_class.new(**input).call(body, signature)
    new_monitor = described_class.new(**input.merge(sequence_id: "202"))
    expect(new_monitor.call(body, signature)).to eq(event_count: 1, duplicate_count: 1)
    expect(workspace.events.sole.properties.fetch("monitored_pair_id")).to eq(
      WelcomeSequenceHealth::Manifest.pair_id(connection_id, "101", "201")
    )

    changed = event.deep_dup
    changed["data"]["subscriber"]["id"] = 16
    invalid = JSON.generate(delivery_id: 42, events: [changed])
    expect do
      new_monitor.call(invalid, signer.sign(invalid, connection_id: connection_id))
    end.to raise_error(EventStore::IdempotencyConflict)
  end
end
