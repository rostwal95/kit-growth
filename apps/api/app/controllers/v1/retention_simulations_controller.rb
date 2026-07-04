# frozen_string_literal: true

module V1
  class RetentionSimulationsController < BaseController
    def create
      experiment = Experiment.find_by!(key: "retention-nudge-v1")
      events = Experiments::ConversionTracker.creator_reactivated!(workspace: @workspace)
      readout = Experiments::ReadoutService.generate!(experiment: experiment)

      render json: {
        data: {
          simulated: true,
          external_requests: false,
          event_ids: events.map { |event| event[:event_id] || event["event_id"] || event[:id] || event["id"] },
          readout: {
            id: readout.id,
            status: readout.status,
            results: readout.results,
            limitations: readout.limitations
          }
        }
      }
    end
  end
end
