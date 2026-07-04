# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Event store adapter parity" do
  let(:workspace) { Workspace.create!(name: "Adapter Parity Workspace") }
  let(:subscriber) { Subscriber.create!(workspace: workspace, email: "parity@example.com", status: "active") }
  let(:event_id) { SecureRandom.uuid }
  let(:occurred_at) { Time.current.change(usec: 123_456) }
  let(:attributes) do
    {
      event_id: event_id,
      event_name: "experiment_exposed",
      schema_version: 1,
      workspace_id: workspace.id,
      actor_type: "user",
      actor_id: SecureRandom.uuid,
      subject_type: "workspace",
      subject_id: workspace.id,
      source: "parity_spec",
      subscriber_id: subscriber.id,
      content_type: "broadcast",
      content_id: SecureRandom.uuid,
      experiment_id: SecureRandom.uuid,
      variant_id: SecureRandom.uuid,
      occurred_at: occurred_at,
      properties: { "nested" => { "value" => 1 }, "enabled" => true }
    }
  end
  let(:contract_keys) do
    %i[
      event_id workspace_id event_name event_type schema_version source actor_type actor_id subject_type subject_id
      subscriber_id content_type content_id experiment_id variant_id properties
    ]
  end

  it "matches insertion, replay, conflict, filtering, and serialized envelope behavior" do
    postgres_first = PostgresStore::EventsRepository.write_event(**attributes)
    cassandra_first = CassandraStore::EventsRepository.write_event(**attributes)

    expect(postgres_first.slice(*contract_keys)).to eq(cassandra_first.slice(*contract_keys))
    expect(postgres_first[:inserted]).to be(true)
    expect(cassandra_first[:inserted]).to be(true)

    expect(PostgresStore::EventsRepository.write_event(**attributes)[:inserted]).to be(false)
    expect(CassandraStore::EventsRepository.write_event(**attributes)[:inserted]).to be(false)

    conflicting = attributes.merge(properties: { "enabled" => false })
    expect { PostgresStore::EventsRepository.write_event(**conflicting) }
      .to raise_error(EventStore::IdempotencyConflict)
    expect { CassandraStore::EventsRepository.write_event(**conflicting) }
      .to raise_error(EventStore::IdempotencyConflict)

    fetched = CassandraStore::EventsRepository.fetch_events(
      day: occurred_at.to_date,
      workspace_id: workspace.id,
      subscriber_id: subscriber.id,
      content_type: "broadcast",
      content_id: attributes[:content_id],
      event_type: "experiment_exposed",
      limit: 10
    ).find { |event| event[:event_id] == event_id }

    expect(fetched).to include(cassandra_first.slice(*contract_keys).except(:event_type))
  end
end
