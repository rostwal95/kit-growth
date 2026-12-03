# frozen_string_literal: true

class ApplySendgridFeedbackJob < ApplicationJob
  queue_as :default

  def perform(observations)
    return unless EventStore.certified_for_experiments?

    observations.each { |observation| Broadcasts::SendgridFeedback.apply(observation) }
  end
end
