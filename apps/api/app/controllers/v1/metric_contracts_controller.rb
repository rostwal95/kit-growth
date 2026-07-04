# frozen_string_literal: true

module V1
  class MetricContractsController < BaseController
    def index
      render json: { data: Metrics::ContractRegistry.all }
    end
  end
end
