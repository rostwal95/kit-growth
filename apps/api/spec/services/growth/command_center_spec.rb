# frozen_string_literal: true

require "rails_helper"

RSpec.describe Growth::CommandCenter do
  it "connects the opportunity, experiment, metric contract, readout, and quality state" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)

    report = described_class.call(workspace: workspace, scenario: "new_creator", range: "30d")

    expect(report.dig(:meta, :illustrative)).to be(true)
    expect(report.dig(:opportunities, 0, "experiment_key")).to eq(experiment.key)
    expect(report.dig(:active_experiment, :metric_contract_key)).to eq("activation.capture_published_24h")
    expect(report.dig(:current_readout, :status)).to eq("insufficient_evidence")
    expect(report.fetch(:metric_contracts).first.fetch("key")).to eq("activation.capture_published_24h")
    expect(report.dig(:data_quality, :ready_for_experiments)).to be(true)
  end

  it "infers a growing scenario for an active workspace" do
    now = Time.current
    create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    Subscriber.create!(workspace: workspace, email: "growth@example.test", status: "active")

    report = described_class.call(workspace: workspace)

    expect(report.dig(:meta, :scenario)).to eq("growing_creator")
  end
end
