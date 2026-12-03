# frozen_string_literal: true

require "rails_helper"

RSpec.describe Rollups::Rebuilder do
  let(:workspace) { Workspace.create!(name: "Rebuild Workspace") }

  it "reconstructs managed rollups from immutable events" do
    2.times do |index|
      IngestEventJob.perform_now(
        event_id: SecureRandom.uuid,
        event_name: "profile_view",
        workspace_id: workspace.id,
        occurred_at: Time.utc(2026, 7, 3, 12, index, 0),
        source: "spec",
        properties: {}
      )
    end

    DailyRollup.find_by!(workspace: workspace, metric: "profile_views").update!(value: 99)
    expect(Rollups::Reconciler.call(workspace_id: workspace.id).fetch(:consistent)).to be(false)

    result = described_class.call(workspace_id: workspace.id)

    expect(result.fetch(:consistent)).to be(true)
    expect(DailyRollup.find_by!(workspace: workspace, metric: "profile_views").value).to eq(2)
  end

  it "preserves existing rollups when the selected event store cannot be rebuilt" do
    rollup = workspace.daily_rollups.create!(day: Date.current, metric: "profile_views", dimensions: {}, value: 7)
    allow(EventStore).to receive(:adapter).and_return(CassandraStore::EventsRepository)

    expect { described_class.call(workspace_id: workspace.id) }.to raise_error(ArgumentError, /PostgreSQL/)
    expect(rollup.reload.value).to eq(7)
  end
end
