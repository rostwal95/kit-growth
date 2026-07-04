# frozen_string_literal: true

module V1
  class GrowthCommandCenterController < BaseController
    def show
      render json: { data: command_center }
    rescue ArgumentError => e
      render_error(code: "invalid_growth_query", message: e.message, status: :unprocessable_content)
    end

    private

    def command_center
      Growth::CommandCenter.call(
        workspace: @workspace,
        scenario: params[:scenario],
        range: params[:range] || "30d"
      )
    end
  end
end
