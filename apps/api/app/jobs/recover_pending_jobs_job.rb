# frozen_string_literal: true

class RecoverPendingJobsJob < ApplicationJob
  queue_as :default

  def perform
    recover(WelcomeSequenceHealth::DispatchPending)
    recover(Broadcasts::DispatchDue)
  end

  private

  def recover(dispatcher)
    dispatcher.call
  rescue StandardError => error
    Rails.error.report(error, context: { dispatcher: dispatcher.name })
  end
end
