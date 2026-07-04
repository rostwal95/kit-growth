# frozen_string_literal: true

require "digest"

module Experiments
  class Allocator
    def self.call(experiment:, unit_id:, allocation_version: experiment.allocation_version)
      variants = experiment.experiment_variants.order(:key).to_a
      total = variants.sum(&:allocation_weight)
      raise ArgumentError, "Experiment allocations must total 10000 basis points" unless total == 10_000

      seed = [experiment.id, allocation_version, experiment.unit_type, unit_id].join(":")
      bucket = Digest::SHA256.hexdigest(seed)[0, 16].to_i(16) % 10_000
      variants.find do |variant|
        bucket -= variant.allocation_weight
        bucket.negative?
      end || raise(ArgumentError, "Experiment has no allocatable variant")
    end
  end
end
