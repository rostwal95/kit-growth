# frozen_string_literal: true

module V1
  class GrowthOpportunitiesController < GrowthCommandCenterController
    def index
      report = command_center
      render json: { data: report.fetch(:opportunities), meta: report.fetch(:meta) }
    rescue ArgumentError => e
      render_error(code: "invalid_growth_query", message: e.message, status: :unprocessable_content)
    end
  end
end
