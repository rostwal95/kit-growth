# frozen_string_literal: true

require "rails_helper"

RSpec.describe Experiments::Allocator do
  it "returns the same variant for the same versioned allocation seed" do
    experiment, = create_experiment
    unit_id = SecureRandom.uuid

    variants = Array.new(5) { described_class.call(experiment: experiment, unit_id: unit_id) }

    expect(variants.map(&:id).uniq.one?).to be(true)
  end

  it "includes the allocation version in the deterministic seed" do
    experiment, = create_experiment
    unit_id = loop do
      candidate = SecureRandom.uuid
      v1 = described_class.call(experiment: experiment, unit_id: candidate, allocation_version: 1)
      v2 = described_class.call(experiment: experiment, unit_id: candidate, allocation_version: 2)
      break candidate if v1.id != v2.id
    end

    v1 = described_class.call(experiment: experiment, unit_id: unit_id, allocation_version: 1)
    v2 = described_class.call(experiment: experiment, unit_id: unit_id, allocation_version: 2)
    expect(v2.id).not_to eq(v1.id)
  end
end
