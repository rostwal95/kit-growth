# frozen_string_literal: true

require "rails_helper"

RSpec.describe Experiment do
  it "supports the explicit lifecycle" do
    experiment, = create_experiment

    experiment.pause!
    expect(experiment.status).to eq("paused")
    experiment.start!
    expect(experiment.status).to eq("running")
    experiment.complete!
    expect(experiment.status).to eq("completed")
    expect(experiment.ends_at).to be_present
    expect { experiment.start! }.to raise_error(Experiment::InvalidTransition)
  end

  it "rejects an inverted experiment window" do
    experiment, = create_experiment

    expect(experiment.update(ends_at: experiment.starts_at - 1.second)).to be(false)
    expect(experiment.errors[:ends_at]).to include("must be on or after starts_at")
  end

  it "rebuilds a seeded experiment fixture without duplicate keys" do
    first, = create_experiment
    second, = create_experiment(flag_enabled: false)

    expect(second.id).to eq(first.id)
    expect(Experiment.where(key: second.key).count).to eq(1)
    expect(FeatureFlag.where(key: second.feature_flag_key).count).to eq(1)
    expect(FeatureFlag.find_by!(key: second.feature_flag_key).enabled).to be(false)
    expect(second.experiment_variants.count).to eq(2)
  end
end
