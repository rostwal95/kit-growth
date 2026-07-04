# frozen_string_literal: true

class IngestEventJob < ApplicationJob
  queue_as :default

  def perform(event_id:, workspace_id:, event_name: nil, event_type: nil, properties: nil, payload: nil,
    occurred_at: nil, schema_version: 1, source: "api", actor_type: nil, actor_id: nil, subject_type: nil,
    subject_id: nil, subscriber_id: nil, content_type: nil, content_id: nil, experiment_id: nil, variant_id: nil)
    envelope = Measurement::EventEnvelope.build!(
      event_id: event_id,
      workspace_id: workspace_id,
      event_name: event_name || event_type,
      properties: properties || payload || {},
      occurred_at: occurred_at || Time.current,
      schema_version: schema_version,
      source: source,
      actor_type: actor_type,
      actor_id: actor_id,
      subject_type: subject_type,
      subject_id: subject_id,
      subscriber_id: subscriber_id,
      content_type: content_type,
      content_id: content_id,
      experiment_id: experiment_id,
      variant_id: variant_id
    )

    return persist_and_project(envelope) unless EventStore.certified_for_experiments?

    Event.transaction { persist_and_project(envelope) }
  end

  private

  def persist_and_project(envelope)
    result = EventStore.write_event(**envelope.to_h)
    Rollups::ProjectionCoordinator.project_once!(envelope)

    result
  end
end
