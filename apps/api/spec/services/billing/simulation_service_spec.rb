# frozen_string_literal: true

require "rails_helper"

RSpec.describe Billing::SimulationService do
  let(:workspace) { Workspace.create!(name: "Billing Simulation") }

  it "records a credential-free upgrade trace once and replays its response" do
    first = described_class.call(
      workspace: workspace,
      operation: "upgrade",
      plan_key: "creator-pro",
      idempotency_key: "upgrade-1"
    )
    replay = described_class.call(
      workspace: workspace,
      operation: "upgrade",
      plan_key: "creator-pro",
      idempotency_key: "upgrade-1"
    )

    expect(first.replayed).to be(false)
    expect(replay.replayed).to be(true)
    expect(first.response).to eq(replay.response)
    expect(first.response.dig("data", "external_requests")).to be(false)
    expect(Event.where(workspace: workspace, event_type: "billing_upgrade_started").count).to eq(1)
    expect(Event.where(workspace: workspace, event_type: "billing_upgrade_completed").count).to eq(1)
  end

  it "rejects an idempotency key reused for a different plan" do
    described_class.call(
      workspace: workspace,
      operation: "preview",
      plan_key: "creator",
      idempotency_key: "preview-1"
    )

    expect do
      described_class.call(
        workspace: workspace,
        operation: "preview",
        plan_key: "creator-pro",
        idempotency_key: "preview-1"
      )
    end.to raise_error(Billing::SimulationService::Error) { |error| expect(error.code).to eq("idempotency_conflict") }
  end

  it "rolls the trace and reservation back when event persistence fails" do
    allow(IngestEventJob).to receive(:perform_now).and_raise("event store unavailable")

    expect do
      described_class.call(
        workspace: workspace,
        operation: "upgrade",
        plan_key: "creator-pro",
        idempotency_key: "retryable-upgrade"
      )
    end.to raise_error("event store unavailable")

    expect(Event.where(workspace: workspace)).to be_empty
    expect(IdempotencyKey.where(workspace: workspace, key: "billing:retryable-upgrade")).to be_empty
  end
end
