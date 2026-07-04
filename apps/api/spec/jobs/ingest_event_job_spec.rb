# frozen_string_literal: true

require "rails_helper"

RSpec.describe IngestEventJob do
  let(:workspace) { Workspace.create!(name: "Measurement Workspace") }
  let(:event_id) { SecureRandom.uuid }
  let(:occurred_at) { Time.utc(2026, 7, 3, 12, 0, 0) }
  let(:attributes) do
    {
      event_id: event_id,
      event_name: "email_open",
      workspace_id: workspace.id,
      occurred_at: occurred_at,
      source: "spec",
      content_type: "broadcast",
      content_id: SecureRandom.uuid,
      properties: { provider: "fake" }
    }
  end

  it "persists and projects a retried event exactly once" do
    2.times { described_class.perform_now(**attributes) }

    expect(Event.where(id: event_id).count).to eq(1)
    rollup = DailyRollup.find_by!(workspace: workspace, metric: "broadcast_opens")
    expect(rollup.value).to eq(1)
  end

  it "rejects reuse of an event ID for a different envelope" do
    described_class.perform_now(**attributes)

    expect do
      described_class.perform_now(**attributes.merge(properties: { provider: "different" }))
    end.to raise_error(EventStore::IdempotencyConflict)
  end

  it "rolls back the raw event when projection fails so a retry can recover" do
    allow(Rollups::Incrementer).to receive(:increment_for_event!).and_raise("projection failed")

    expect { described_class.perform_now(**attributes) }.to raise_error("projection failed")
    expect(Event.where(id: event_id)).not_to exist

    allow(Rollups::Incrementer).to receive(:increment_for_event!).and_call_original
    described_class.perform_now(**attributes)

    expect(Event.where(id: event_id)).to exist
    expect(DailyRollup.find_by!(workspace: workspace, metric: "broadcast_opens").value).to eq(1)
  end

  it "keeps stored events immutable" do
    described_class.perform_now(**attributes)

    event = Event.find(event_id)
    expect(event.update(event_type: "email_click")).to be(false)
    expect(event.errors.full_messages).to include("Events are immutable")
  end

  it "repairs and projects a retried Cassandra event exactly once" do
    allow(EventStore).to receive(:adapter).and_return(CassandraStore::EventsRepository)
    cassandra_attributes = attributes.merge(event_id: SecureRandom.uuid, content_id: SecureRandom.uuid)

    2.times { described_class.perform_now(**cassandra_attributes) }

    expect(Event.where(id: cassandra_attributes[:event_id])).not_to exist
    expect(EventProjection.where(workspace: workspace, event_id: cassandra_attributes[:event_id]).count).to eq(1)
    dimensions = Rollups::Incrementer.dimensions_for(
      content_type: cassandra_attributes[:content_type],
      content_id: cassandra_attributes[:content_id]
    )
    rollup = DailyRollup.find_by!(
      workspace: workspace,
      day: cassandra_attributes[:occurred_at].to_date,
      metric: "broadcast_opens",
      dimensions: dimensions
    )
    expect(rollup.value).to eq(1)
  end
end
