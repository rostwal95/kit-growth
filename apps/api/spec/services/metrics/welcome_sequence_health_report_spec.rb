# frozen_string_literal: true

require "rails_helper"

RSpec.describe Metrics::WelcomeSequenceHealthReport do
  let(:as_of) { Time.iso8601("2026-07-15T12:00:00Z") }
  let(:monitor) do
    WelcomeSequenceMonitor.create!(workspace: Workspace.create!(name: "Health report"), connection_id: SecureRandom.uuid,
      status: "connected", form_id: "101", sequence_id: "201")
  end

  def observe(name, subject, at, resource:)
    workflow = monitor.workflow
    resource_id = resource == workflow.input_event.resource ? monitor.form_id : monitor.sequence_id
    EventStore.write_event(
      event_id: SecureRandom.uuid,
      workspace_id: monitor.workspace_id,
      event_name: name,
      source: workflow.source,
      subject_id: subject,
      content_type: "kit_#{resource}",
      content_id: workflow.content_id(monitor.connection_id, resource, resource_id),
      occurred_at: at,
      properties: { monitored_pair_id: workflow.pair_id(monitor.connection_id, monitor.form_id, monitor.sequence_id) }
    )
  end

  it "deduplicates subscribers and accepts enrollment at the 24-hour boundary using event time" do
    manifest = WelcomeSequenceHealth::Manifest
    enrolled = SecureRandom.uuid
    late = SecureRandom.uuid
    pending = SecureRandom.uuid
    earliest = as_of - 25.hours
    observe(manifest::SEQUENCE_EVENT, enrolled, earliest + 24.hours, resource: "sequence")
    observe(manifest::FORM_EVENT, enrolled, earliest + 1.minute, resource: "form")
    observe(manifest::FORM_EVENT, enrolled, earliest, resource: "form")
    observe(manifest::FORM_EVENT, late, earliest, resource: "form")
    observe(manifest::SEQUENCE_EVENT, late, earliest + 24.hours + 1.second, resource: "sequence")
    observe(manifest::FORM_EVENT, pending, as_of - 23.hours, resource: "form")

    result = described_class.new(monitor, as_of: as_of).call

    expect(result).to include(eligible_count: 2, enrolled_count: 1, pending_count: 1, enrollment_rate: 0.5,
      median_minutes: 1440.0, last_event_at: (earliest + 24.hours + 1.second).iso8601)
  end

  context "for purchase-to-tag health" do
    let(:monitor) do
      WelcomeSequenceMonitor.create!(workspace: Workspace.create!(name: "Order readout"), connection_id: SecureRandom.uuid,
        workflow_key: "purchase-to-tag-health", status: "connected", form_id: "401", sequence_id: "301")
    end

    it "counts an in-window acknowledgement only for its matching order" do
      purchase = "kit_purchase_observed"
      tag = "kit_purchase_tag_observed"
      tagged = SecureRandom.uuid
      late = SecureRandom.uuid
      pending = SecureRandom.uuid
      unmatched = SecureRandom.uuid
      purchase_at = as_of - 25.hours
      observe(tag, unmatched, purchase_at + 3.minutes, resource: "tag")
      observe(tag, tagged, purchase_at + 24.hours, resource: "tag")
      observe(tag, late, purchase_at + 24.hours + 1.second, resource: "tag")
      observe(purchase, late, purchase_at, resource: "product")
      observe(purchase, tagged, purchase_at, resource: "product")
      observe(purchase, tagged, purchase_at + 1.minute, resource: "product")
      observe(purchase, pending, as_of - 23.hours, resource: "product")

      expect(described_class.new(monitor, as_of: as_of).call).to include(
        eligible_count: 2, enrolled_count: 1, pending_count: 1, enrollment_rate: 0.5, median_minutes: 1440.0
      )
    end
  end
end
