# frozen_string_literal: true

module V1
  class GrowthReadoutsController < GrowthCommandCenterController
    def index
      report = command_center
      render json: {
        data: report.fetch(:readout_history),
        meta: report.fetch(:meta).merge(current: report.fetch(:current_readout))
      }
    rescue ArgumentError => e
      render_error(code: "invalid_growth_query", message: e.message, status: :unprocessable_content)
    end
  end
end
