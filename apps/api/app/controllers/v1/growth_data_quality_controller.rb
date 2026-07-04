# frozen_string_literal: true

module V1
  class GrowthDataQualityController < BaseController
    def show
      render json: { data: Metrics::Repository.new(workspace: @workspace).data_quality_status }
    end
  end
end
