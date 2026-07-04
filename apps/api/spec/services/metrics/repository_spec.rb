# frozen_string_literal: true

require "rails_helper"

RSpec.describe Metrics::Repository do
  let(:workspace) { Workspace.create!(name: "Quality Workspace") }

  it "fails closed before measurement has been observed" do
    status = described_class.new(workspace: workspace).data_quality_status

    expect(status).to include(status: "not_ready", ready_for_experiments: false)
    expect(status[:reasons]).to include("no_events_observed")
  end

  it "opens the experiment gate after reliable data and all certifications pass" do
    IngestEventJob.perform_now(
      event_id: SecureRandom.uuid,
      event_name: "profile_view",
      workspace_id: workspace.id,
      occurred_at: Time.current,
      source: "spec",
      properties: {}
    )

    status = described_class.new(workspace: workspace).data_quality_status

    expect(status).to include(status: "ready", ready_for_experiments: true, data_reliable: true)
    expect(status[:reasons]).to be_empty
    expect(status[:pending_certifications]).to be_empty
  end
end
